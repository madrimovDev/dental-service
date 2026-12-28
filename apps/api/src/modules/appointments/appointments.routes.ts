import { fail, ok } from '@dental/core';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import type { Database } from '../../db/client.ts';
import type { AuditLogger } from '../../lib/audit-logger.ts';
import {
  BRANCH_FORBIDDEN_CODE,
  BRANCH_FORBIDDEN_MESSAGE,
  branchIdFromJson,
  isBranchAllowed,
  loadBranchScope,
  requireBranchScope,
} from '../../lib/branch-scope.ts';
import { requireModuleInDesktop } from '../../lib/license-middleware.ts';
import { apiResponseSchema, errorResponseSchema, okJson } from '../../lib/openapi.ts';
import { authMiddleware } from '../../middleware/auth.ts';
import { requirePermission } from '../../middleware/require-permission.ts';
import { rlsMiddleware } from '../../middleware/rls.ts';
import { toAppointmentDto } from './appointments.mapper.ts';
import {
  appointmentDtoSchema,
  appointmentIdParamSchema,
  bookingContextDtoSchema,
  bookingContextQuery,
  cancelAppointmentBodySchema,
  createAppointmentSchema,
  doctorListItemDtoSchema,
  listAppointmentsQuery,
  updateAppointmentSchema,
} from './appointments.schema.ts';
import type { AppointmentsService } from './appointments.service.ts';
import { AppointmentTransitionError } from './appointments.transitions.ts';

/** Standart 404 response — get / patch / cancel endpoint'lar uchun. */
const notFoundResponse = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Appointment not found',
  },
};

/**
 * 409 Conflict response — create / patch endpoint'lar uchun. Kodlar:
 * `conflict.doctor_busy`, `conflict.patient_busy` (CLI-471),
 * `schedule.outside_working_hours` (A6), `schedule.doctor_on_time_off` (A6).
 */
const conflictResponse = {
  409: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description:
      'Scheduling conflict (doctor busy / patient busy / outside working hours / on time-off)',
  },
};

/** FX-02: begona/mavjud bo'lmagan bemor/doktor/yordamchi/filial → 404. */
const isRefNotFound = (code: string) =>
  code === 'patient.not_found' ||
  code === 'doctor.not_found' ||
  code === 'assistant.not_found' ||
  code === 'branch.not_found';

export const appointmentRoutes = (deps: {
  db: Database;
  audit: AuditLogger;
  /**
   * CLI-425: bir marta app.ts'da qurilgan (reminder-queue wiring bilan) —
   * queue.routes.ts ham shu xil instansiyani ulaydi (shared completion path,
   * preventive-recall hook har ikki yo'ldan ham bir xil ishlaydi).
   */
  service: AppointmentsService;
}) => {
  const app = new OpenAPIHono();
  app.use('*', requireModuleInDesktop('appointments'));
  app.use('*', authMiddleware());
  app.use('*', rlsMiddleware(deps.db));

  const service = deps.service;

  // ─── GET / — list ─────────────────────────────────────────────────────────

  const listRoute = createRoute({
    method: 'get',
    path: '/',
    tags: ['appointments'],
    operationId: 'listAppointments',
    middleware: [
      requirePermission('appointment.view'),
      requireBranchScope('appointment.view', (c) => c.req.query('branchId')),
    ] as const,
    request: {
      query: listAppointmentsQuery,
    },
    responses: okJson(z.array(appointmentDtoSchema), 'List of appointments'),
  });

  app.openapi(listRoute, async (c) => {
    const query = c.req.valid('query');
    // FX-133: filial filtri berilmasa — faqat chaqiruvchining filiallari (owner/tenant-wide → hammasi).
    let branchIds: string[] | undefined;
    if (!query.branchId) {
      const scope = await loadBranchScope(c, 'appointment.view');
      if (scope.kind === 'branches') branchIds = scope.branchIds;
    }
    const rows = await service.list(c, query, branchIds);
    return c.json(ok(rows.map(toAppointmentDto)), 200);
  });

  // ─── POST / — create ──────────────────────────────────────────────────────

  const createAppointmentRoute = createRoute({
    method: 'post',
    path: '/',
    tags: ['appointments'],
    operationId: 'createAppointment',
    middleware: [
      requirePermission('appointment.create'),
      requireBranchScope('appointment.create', branchIdFromJson),
    ] as const,
    request: {
      body: { content: { 'application/json': { schema: createAppointmentSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(appointmentDtoSchema) } },
        description: 'Appointment created',
      },
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Validation error',
      },
      401: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Unauthorized',
      },
      403: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Forbidden',
      },
      ...notFoundResponse,
      ...conflictResponse,
      422: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Doctor is not assigned to this branch (schedule.doctor_not_in_branch)',
      },
    },
  });

  app.openapi(createAppointmentRoute, async (c) => {
    const body = c.req.valid('json');
    const result = await service.create(c, body);
    if (!result.ok) {
      // Konflikt oilasi (409): doctor_busy + ish-soati/time-off guard'lari (A6).
      if (
        result.code === 'conflict.doctor_busy' ||
        result.code === 'conflict.patient_busy' ||
        result.code === 'conflict.slot_busy' ||
        result.code === 'schedule.outside_working_hours' ||
        result.code === 'schedule.doctor_on_time_off'
      )
        return c.json(fail(result.code, result.code), 409);
      if (result.code === 'schedule.doctor_not_in_branch')
        return c.json(fail(result.code, result.code), 422);
      if (isRefNotFound(result.code)) return c.json(fail(result.code, result.code), 404);
      return c.json(fail(result.code, result.code), 400);
    }
    if (!result.appointment)
      return c.json(fail('insert.failed', 'Appointment creation failed'), 400);
    return c.json(ok(toAppointmentDto(result.appointment)), 201);
  });

  // ─── GET /doctors — yozilish uchun doktorlar ro'yxati (CLI-154) ────────────
  // Static path — `/{id}` dan OLDIN ro'yxatdan o'tadi (param bilan to'qnashmasin).

  const listDoctorsRoute = createRoute({
    method: 'get',
    path: '/doctors',
    tags: ['appointments'],
    operationId: 'listDoctors',
    middleware: [
      requirePermission('appointment.view'),
      requireBranchScope('appointment.view', (c) => c.req.query('branchId')),
    ] as const,
    request: { query: z.object({ branchId: z.string().uuid().optional() }) },
    responses: okJson(z.array(doctorListItemDtoSchema), 'List of doctors for booking'),
  });

  app.openapi(listDoctorsRoute, async (c) => {
    const { branchId } = c.req.valid('query');
    const rows = await service.listDoctors(c, branchId);
    return c.json(ok(rows), 200);
  });

  // ─── GET /booking-context — lab muddati + reja bosqichi taklifi (UI-R3) ────

  const bookingContextRoute = createRoute({
    method: 'get',
    path: '/booking-context',
    tags: ['appointments'],
    operationId: 'getBookingContext',
    middleware: [requirePermission('appointment.create')] as const,
    request: { query: bookingContextQuery },
    responses: okJson(bookingContextDtoSchema, 'Booking context for a patient'),
  });

  app.openapi(bookingContextRoute, async (c) => {
    const { patientId } = c.req.valid('query');
    return c.json(ok(await service.bookingContext(c, patientId)), 200);
  });

  // ─── GET /{id} — get by id ────────────────────────────────────────────────

  const getRoute = createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['appointments'],
    operationId: 'getAppointment',
    middleware: [
      requirePermission('appointment.view'),
      requireBranchScope(
        'appointment.view',
        async (c) => (await service.getById(c, c.req.param('id') ?? ''))?.branchId,
      ),
    ] as const,
    request: {
      params: appointmentIdParamSchema,
    },
    responses: { ...okJson(appointmentDtoSchema, 'Appointment'), ...notFoundResponse },
  });

  app.openapi(getRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.getById(c, id);
    if (!row) return c.json(fail('appointment.not_found', 'Appointment not found'), 404);
    return c.json(ok(toAppointmentDto(row)), 200);
  });

  // ─── PATCH /{id} — update ─────────────────────────────────────────────────

  const updateRoute = createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['appointments'],
    operationId: 'updateAppointment',
    middleware: [
      requirePermission('appointment.edit'),
      requireBranchScope(
        'appointment.edit',
        async (c) => (await service.getById(c, c.req.param('id') ?? ''))?.branchId,
      ),
    ] as const,
    request: {
      params: appointmentIdParamSchema,
      body: { content: { 'application/json': { schema: updateAppointmentSchema } } },
    },
    responses: {
      ...okJson(appointmentDtoSchema, 'Updated appointment'),
      403: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Forbidden',
      },
      ...notFoundResponse,
      ...conflictResponse,
      422: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Doctor is not assigned to this branch (schedule.doctor_not_in_branch)',
      },
    },
  });

  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    if (body.status === 'cancelled') {
      const perms = c.get('accessClaims')?.perms ?? [];
      if (!perms.includes('@owner') && !perms.includes('appointment.cancel'))
        return c.json(fail('permission.denied', 'Permission required: appointment.cancel'), 403);
      const branchId = (await service.getById(c, id))?.branchId;
      if (branchId && !(await isBranchAllowed(c, 'appointment.cancel', branchId)))
        return c.json(fail(BRANCH_FORBIDDEN_CODE, BRANCH_FORBIDDEN_MESSAGE), 403);
    }
    let result: Awaited<ReturnType<typeof service.update>>;
    try {
      result = await service.update(c, id, body, { returnStock: true });
    } catch (e) {
      // CLI-409: state-machine violation → 400 (invalid_transition / terminal).
      if (e instanceof AppointmentTransitionError) return c.json(fail(e.code, e.message), 400);
      throw e;
    }
    if (!result.ok) {
      // Konflikt oilasi (409): doctor_busy + ish-soati/time-off guard'lari (A6).
      if (
        result.code === 'conflict.doctor_busy' ||
        result.code === 'conflict.patient_busy' ||
        result.code === 'conflict.slot_busy' ||
        result.code === 'schedule.outside_working_hours' ||
        result.code === 'schedule.doctor_on_time_off'
      )
        return c.json(fail(result.code, result.code), 409);
      if (result.code === 'schedule.doctor_not_in_branch')
        return c.json(fail(result.code, result.code), 422);
      if (result.code === 'not_found' || isRefNotFound(result.code))
        return c.json(fail(result.code, result.code), 404);
      return c.json(fail(result.code, result.code), 400);
    }
    if (!result.appointment)
      return c.json(fail('appointment.not_found', 'Appointment not found'), 404);
    return c.json(ok(toAppointmentDto(result.appointment)), 200);
  });

  // ─── POST /{id}/cancel — cancel ───────────────────────────────────────────

  const cancelRoute = createRoute({
    method: 'post',
    path: '/{id}/cancel',
    tags: ['appointments'],
    operationId: 'cancelAppointment',
    middleware: [
      requirePermission('appointment.cancel'),
      requireBranchScope(
        'appointment.cancel',
        async (c) => (await service.getById(c, c.req.param('id') ?? ''))?.branchId,
      ),
    ] as const,
    request: {
      params: appointmentIdParamSchema,
      body: {
        required: false,
        content: { 'application/json': { schema: cancelAppointmentBodySchema } },
      },
    },
    responses: {
      ...okJson(appointmentDtoSchema, 'Cancelled appointment'),
    },
  });

  app.openapi(cancelRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    let result: Awaited<ReturnType<typeof service.cancel>>;
    try {
      result = await service.cancel(c, id, body?.reason, { returnStock: true });
    } catch (e) {
      // CLI-409: completed'ni cancel qilishga urinish → 400 invalid_transition/terminal.
      if (e instanceof AppointmentTransitionError) return c.json(fail(e.code, e.message), 400);
      throw e;
    }
    if (!result.ok) return c.json(fail(result.code, result.code), 400);
    if (!result.appointment)
      return c.json(fail('appointment.not_found', 'Appointment not found'), 400);
    return c.json(ok(toAppointmentDto(result.appointment)), 200);
  });

  return app;
};
