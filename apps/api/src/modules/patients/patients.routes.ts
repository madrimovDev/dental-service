import { fail, ok } from '@dental/core';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import type { Database } from '../../db/client.ts';
import type { AuditLogger } from '../../lib/audit-logger.ts';
import {
  canGiveDiscount,
  DISCOUNT_FORBIDDEN_CODE,
  DISCOUNT_FORBIDDEN_MESSAGE,
  PatientDiscountExceedsMaxError,
} from '../../lib/discount.ts';
import { requireModuleInDesktop } from '../../lib/license-middleware.ts';
import { apiResponseSchema, errorResponseSchema, okJson } from '../../lib/openapi.ts';
import { CrossEntityError } from '../../lib/ownership.ts';
import { authMiddleware } from '../../middleware/auth.ts';
import {
  requirePermission,
  requirePermissionIfFieldsPresent,
} from '../../middleware/require-permission.ts';
import { rlsMiddleware } from '../../middleware/rls.ts';
import {
  toEmergencyContactDto,
  toMedicalRecordDto,
  toMedicalRecordHistoryEntry,
  toPatientDetailDto,
  toPatientDto,
  toPatientListItemDto,
  toPatientRelativeDto,
  toPatientVisitDto,
} from './patients.mapper.ts';
import { userCanViewBalance, userCanViewRecalls, userHasPiiAccess } from './patients.mask.ts';
import {
  addEmergencyContactSchema,
  addRelativeSchema,
  createPatientSchema,
  emergencyContactDtoSchema,
  emergencyContactParamSchema,
  emergencyContactRemoveResultSchema,
  importPatientsResultSchema,
  importPatientsSchema,
  listQuerySchema,
  medicalRecordDtoSchema,
  medicalRecordHistoryEntrySchema,
  patientArchiveResultSchema,
  patientBalanceSchema,
  patientDetailDtoSchema,
  patientDtoSchema,
  patientIdParamSchema,
  patientListResponseDtoSchema,
  patientRelativeDtoSchema,
  patientRelativeViewSchema,
  patientTelegramUnlinkResultSchema,
  patientVisitSchema,
  phoneCheckQuerySchema,
  phoneCheckResultSchema,
  relativeParamSchema,
  relativeRemoveResultSchema,
  setPatientPhotoSchema,
  updateMedicalRecordSchema,
  updatePatientSchema,
} from './patients.schema.ts';
import { createPatientsService, PatientRelativeConflictError } from './patients.service.ts';

/** Standart 404 — get / patch / archive / medical endpoint'lar uchun. */
const patientNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Patient not found',
  },
};

const medicalNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Medical record not found',
  },
};

const relativeNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Relative link not found',
  },
};

const emergencyContactNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Emergency contact not found',
  },
};

export const patientRoutes = (deps: {
  db: Database;
  audit: AuditLogger;
  // CLI-474 (L7): bemor ro'yxati no-show strike bayrog'i uchun narrow hook.
  noShowStrike?: {
    activeCountForPatients: (
      c: import('hono').Context,
      patientIds: string[],
    ) => Promise<Map<string, number>>;
  };
}) => {
  const app = new OpenAPIHono();
  app.use('*', requireModuleInDesktop('patients'));
  app.use('*', authMiddleware());
  app.use('*', rlsMiddleware(deps.db));

  const service = createPatientsService({ audit: deps.audit, noShowStrike: deps.noShowStrike });

  // ─── GET / — list ────────────────────────────────────────────────────────

  const listRoute = createRoute({
    method: 'get',
    path: '/',
    tags: ['patients'],
    operationId: 'listPatients',
    middleware: [requirePermission('patient.view')] as const,
    request: { query: listQuerySchema },
    responses: {
      ...okJson(patientListResponseDtoSchema, 'Paginated list of patients'),
      403: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Filter needs a permission the caller lacks',
      },
    },
  });

  app.openapi(listRoute, async (c) => {
    const query = c.req.valid('query');
    if (query.debt && !userCanViewBalance(c)) {
      return c.json(fail('permission.denied', 'Permission required: cashier.view'), 403);
    }
    if (query.recall && !userCanViewRecalls(c)) {
      return c.json(fail('permission.denied', 'Permission required: recall.view'), 403);
    }
    const result = await service.list(c, query);
    return c.json(
      ok({
        data: result.data.map(toPatientListItemDto),
        meta: result.meta,
      }),
      200,
    );
  });

  // ─── POST / — create ─────────────────────────────────────────────────────

  const createPatientRoute = createRoute({
    method: 'post',
    path: '/',
    tags: ['patients'],
    operationId: 'createPatient',
    middleware: [requirePermission('patient.create')] as const,
    request: {
      body: { content: { 'application/json': { schema: createPatientSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(patientDtoSchema) } },
        description: 'Patient created',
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
    },
  });

  app.openapi(createPatientRoute, async (c) => {
    const body = c.req.valid('json');
    // FT-04.3 (D-2): doimiy chegirma faqat `discount.give` bilan (maydon-darajasidagi gate).
    if (body.defaultDiscountPercent !== undefined && !canGiveDiscount(c)) {
      return c.json(fail(DISCOUNT_FORBIDDEN_CODE, DISCOUNT_FORBIDDEN_MESSAGE), 403);
    }
    try {
      const row = await service.create(c, body);
      return c.json(ok(toPatientDto(row)), 201);
    } catch (e) {
      // FT-04.3 (review): doimiy chegirma tenant chegarasidan oshdi — hech narsa yozilmagan.
      if (e instanceof PatientDiscountExceedsMaxError) {
        return c.json(fail(e.code, e.message, { maxPercent: e.maxPercent }), 400);
      }
      throw e;
    }
  });

  // ─── POST /import — Excel/CSV'dan ommaviy import (FU-24) ──────────────────
  // ⚠️ `/{id}` dan OLDIN (POST `/{id}` yo'q, lekin tartib saqlanadi).

  const importRoute = createRoute({
    method: 'post',
    path: '/import',
    tags: ['patients'],
    operationId: 'importPatients',
    middleware: [requirePermission('patient.import')] as const,
    request: {
      body: { content: { 'application/json': { schema: importPatientsSchema } } },
    },
    responses: okJson(importPatientsResultSchema, 'Import result (per-row)'),
  });

  app.openapi(importRoute, async (c) => {
    const body = c.req.valid('json');
    return c.json(ok(await service.importPatients(c, body)), 200);
  });

  // ─── GET /phone-check — telefon dublikat tekshiruvi (UI-R6) ───────────────
  // ⚠️ `/{id}` dan OLDIN ro'yxatdan o'tadi (aks holda "phone-check" id sifatida tushadi).

  const phoneCheckRoute = createRoute({
    method: 'get',
    path: '/phone-check',
    tags: ['patients'],
    operationId: 'checkPatientPhone',
    middleware: [requirePermission('patient.create')] as const,
    request: { query: phoneCheckQuerySchema },
    responses: okJson(phoneCheckResultSchema, 'Patients already registered with this phone'),
  });

  app.openapi(phoneCheckRoute, async (c) => {
    const { phone } = c.req.valid('query');
    return c.json(ok(await service.phoneCheck(c, phone)), 200);
  });

  // ─── GET /{id} — get by id ───────────────────────────────────────────────

  const getRoute = createRoute({
    method: 'get',
    path: '/{id}',
    tags: ['patients'],
    operationId: 'getPatient',
    middleware: [requirePermission('patient.view')] as const,
    request: { params: patientIdParamSchema },
    responses: { ...okJson(patientDetailDtoSchema, 'Patient'), ...patientNotFound },
  });

  app.openapi(getRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.findById(c, id);
    if (!row) return c.json(fail('patient.not_found', 'Patient not found'), 404);
    return c.json(ok(toPatientDetailDto(row)), 200);
  });

  // ─── GET /{id}/balance — computed balance ────────────────────────────────

  const balanceRoute = createRoute({
    method: 'get',
    path: '/{id}/balance',
    tags: ['patients'],
    operationId: 'getPatientBalance',
    middleware: [requirePermission('cashier.view')] as const,
    request: { params: patientIdParamSchema },
    responses: okJson(patientBalanceSchema, 'Patient balance'),
  });

  app.openapi(balanceRoute, async (c) => {
    const { id } = c.req.valid('param');
    const balance = await service.balanceFor(c, id);
    return c.json(ok(balance), 200);
  });

  // ─── GET /{id}/visits ─────────────────────────────────────────────────────

  const visitsRoute = createRoute({
    method: 'get',
    path: '/{id}/visits',
    tags: ['patients'],
    operationId: 'listPatientVisits',
    middleware: [requirePermission('appointment.view')] as const,
    request: { params: patientIdParamSchema },
    responses: okJson(z.array(patientVisitSchema), 'Patient visits'),
  });

  app.openapi(visitsRoute, async (c) => {
    const { id } = c.req.valid('param');
    const rows = await service.visitsFor(c, id);
    return c.json(ok(rows.map(toPatientVisitDto)), 200);
  });

  // ─── PATCH /{id} — update ────────────────────────────────────────────────

  const updateRoute = createRoute({
    method: 'patch',
    path: '/{id}',
    tags: ['patients'],
    operationId: 'updatePatient',
    // FU-21: PII maydonlari (telefon/passport/manzil) body'da bo'lsa — `patient.view_pii` ham shart
    // (avval faqat web yashirardi; endi backend majburlaydi). Boshqa maydonlar uchun `patient.edit`.
    middleware: [
      requirePermission('patient.edit'),
      requirePermissionIfFieldsPresent(
        ['phone', 'phoneSecondary', 'passport', 'address'],
        'patient.view_pii',
      ),
    ] as const,
    request: {
      params: patientIdParamSchema,
      body: { content: { 'application/json': { schema: updatePatientSchema } } },
    },
    responses: { ...okJson(patientDtoSchema, 'Updated patient'), ...patientNotFound },
  });

  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    // FT-04.3 (D-2): `patient.edit` + `discount.give` (tozalash — `null` — ham).
    if (body.defaultDiscountPercent !== undefined && !canGiveDiscount(c)) {
      return c.json(fail(DISCOUNT_FORBIDDEN_CODE, DISCOUNT_FORBIDDEN_MESSAGE), 403);
    }
    let row: Awaited<ReturnType<typeof service.update>>;
    try {
      row = await service.update(c, id, body);
    } catch (e) {
      // FT-04.3 (review): doimiy chegirma tenant chegarasidan oshdi — yozuvdan oldin rad.
      if (e instanceof PatientDiscountExceedsMaxError) {
        return c.json(fail(e.code, e.message, { maxPercent: e.maxPercent }), 400);
      }
      throw e;
    }
    if (!row) return c.json(fail('patient.not_found', 'Patient not found'), 404);
    return c.json(ok(toPatientDto(row)), 200);
  });

  // ─── PATCH /{id}/photo — bemor avatari (FT-06.2) ─────────────────────────

  const setPhotoRoute = createRoute({
    method: 'patch',
    path: '/{id}/photo',
    tags: ['patients'],
    operationId: 'setPatientPhoto',
    middleware: [requirePermission('patient.edit')] as const,
    request: {
      params: patientIdParamSchema,
      body: { content: { 'application/json': { schema: setPatientPhotoSchema } } },
    },
    responses: {
      ...okJson(patientDtoSchema, 'Patient with updated photo'),
      ...patientNotFound,
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Image is not a face_photo of this patient',
      },
    },
  });

  app.openapi(setPhotoRoute, async (c) => {
    const { id } = c.req.valid('param');
    const { imageId } = c.req.valid('json');
    try {
      const row = await service.setPhoto(c, id, imageId);
      if (!row) return c.json(fail('patient.not_found', 'Patient not found'), 404);
      return c.json(ok(toPatientDto(row)), 200);
    } catch (e) {
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  // ─── DELETE /{id} — archive (soft delete) ────────────────────────────────

  const archiveRoute = createRoute({
    method: 'delete',
    path: '/{id}',
    tags: ['patients'],
    operationId: 'archivePatient',
    middleware: [requirePermission('patient.delete')] as const,
    request: { params: patientIdParamSchema },
    responses: { ...okJson(patientArchiveResultSchema, 'Patient archived'), ...patientNotFound },
  });

  app.openapi(archiveRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.archive(c, id);
    if (!row) return c.json(fail('patient.not_found', 'Patient not found'), 404);
    return c.json(ok({ archived: true as const, id: row.id }), 200);
  });

  // ─── DELETE /{id}/telegram-link — Telegram bog'lanishini uzish (FX-41) ────

  const unlinkTelegramRoute = createRoute({
    method: 'delete',
    path: '/{id}/telegram-link',
    tags: ['patients'],
    operationId: 'unlinkPatientTelegram',
    middleware: [requirePermission('patient.edit')] as const,
    request: { params: patientIdParamSchema },
    responses: {
      ...okJson(patientTelegramUnlinkResultSchema, 'Telegram link removed'),
      ...patientNotFound,
    },
  });

  app.openapi(unlinkTelegramRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.unlinkTelegram(c, id);
    if (!row) return c.json(fail('patient.not_found', 'Patient not found'), 404);
    return c.json(ok({ unlinked: true as const, id: row.id }), 200);
  });

  // ─── Medical record sub-resource ─────────────────────────────────────────

  const getMedicalRoute = createRoute({
    method: 'get',
    path: '/{id}/medical',
    tags: ['patients'],
    operationId: 'getMedicalRecord',
    middleware: [requirePermission('medical_record.view')] as const,
    request: { params: patientIdParamSchema },
    responses: { ...okJson(medicalRecordDtoSchema, 'Medical record'), ...medicalNotFound },
  });

  app.openapi(getMedicalRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.getMedicalRecord(c, id);
    if (!row) return c.json(fail('medical_record.not_found', 'Medical record not found'), 404);
    return c.json(ok(toMedicalRecordDto(row)), 200);
  });

  const updateMedicalRoute = createRoute({
    method: 'patch',
    path: '/{id}/medical',
    tags: ['patients'],
    operationId: 'updateMedicalRecord',
    middleware: [requirePermission('medical_record.edit')] as const,
    request: {
      params: patientIdParamSchema,
      body: { content: { 'application/json': { schema: updateMedicalRecordSchema } } },
    },
    responses: {
      ...okJson(medicalRecordDtoSchema, 'Updated medical record'),
      ...medicalNotFound,
    },
  });

  app.openapi(updateMedicalRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    const row = await service.updateMedicalRecord(c, id, body);
    if (!row) return c.json(fail('medical_record.not_found', 'Medical record not found'), 404);
    return c.json(ok(toMedicalRecordDto(row)), 200);
  });

  // ─── POST /{id}/medical-record/confirm — anamnezni tasdiqlash (UI-D2) ────

  const confirmMedicalRoute = createRoute({
    method: 'post',
    path: '/{id}/medical-record/confirm',
    tags: ['patients'],
    operationId: 'confirmMedicalRecord',
    middleware: [requirePermission('medical_record.edit')] as const,
    request: { params: patientIdParamSchema },
    responses: {
      ...okJson(medicalRecordDtoSchema, 'Anamnez tasdiqlandi'),
      ...medicalNotFound,
    },
  });

  app.openapi(confirmMedicalRoute, async (c) => {
    const { id } = c.req.valid('param');
    const row = await service.confirmMedicalRecord(c, id);
    if (!row) return c.json(fail('medical_record.not_found', 'Medical record not found'), 404);
    return c.json(ok(toMedicalRecordDto(row)), 200);
  });

  // ─── GET /{id}/medical/history — o'zgarishlar tarixi (V2-7) ──────────────

  const medicalHistoryRoute = createRoute({
    method: 'get',
    path: '/{id}/medical/history',
    tags: ['patients'],
    operationId: 'getMedicalRecordHistory',
    middleware: [requirePermission('medical_record.view')] as const,
    request: { params: patientIdParamSchema },
    responses: okJson(z.array(medicalRecordHistoryEntrySchema), 'Medical record change history'),
  });

  app.openapi(medicalHistoryRoute, async (c) => {
    const { id } = c.req.valid('param');
    const rows = await service.medicalRecordHistory(c, id);
    return c.json(ok(rows.map(toMedicalRecordHistoryEntry)), 200);
  });

  // ─── Patient relatives (oila) sub-resource ───────────────────────────────

  const listRelativesRoute = createRoute({
    method: 'get',
    path: '/{id}/relatives',
    tags: ['patients'],
    operationId: 'listPatientRelatives',
    // CLI-474 (L1): LIST (READ) — `patient.view` yetarli, `patient.edit` emas
    // (Nurse/Technician/Accountant `patient.edit`ga ega emas, lekin favqulodda
    // aloqani ko'ra olishi kerak). Faqat WRITE (POST/DELETE) `patient.edit` talab qiladi.
    middleware: [requirePermission('patient.view')] as const,
    request: { params: patientIdParamSchema },
    responses: okJson(z.array(patientRelativeViewSchema), 'List of patient relatives'),
  });

  app.openapi(listRelativesRoute, async (c) => {
    const { id } = c.req.valid('param');
    const rows = await service.listRelatives(c, id);
    return c.json(ok(rows), 200);
  });

  const addRelativeRoute = createRoute({
    method: 'post',
    path: '/{id}/relatives',
    tags: ['patients'],
    operationId: 'addPatientRelative',
    middleware: [requirePermission('patient.edit')] as const,
    request: {
      params: patientIdParamSchema,
      body: { content: { 'application/json': { schema: addRelativeSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(patientRelativeDtoSchema) } },
        description: 'Relative link created',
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
      409: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Duplicate relative link (CLI-474 L5)',
      },
    },
  });

  app.openapi(addRelativeRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const row = await service.addRelative(c, id, body);
      if (!row) throw new Error('Relative link creation failed');
      return c.json(ok(toPatientRelativeDto(row)), 201);
    } catch (e) {
      // CLI-421: cross-entity ownership mismatch (patientId/relativePatientId) → 400.
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      // CLI-474 (L4): o'z-o'ziga havola → 400; (L5): reciprocal/takroriy juftlik → 409.
      if (e instanceof PatientRelativeConflictError) {
        const status = e.code === 'duplicate_link' ? 409 : 400;
        return c.json(fail(`patient_relative.${e.code}`, e.message), status);
      }
      throw e;
    }
  });

  const removeRelativeRoute = createRoute({
    method: 'delete',
    path: '/{id}/relatives/{relId}',
    tags: ['patients'],
    operationId: 'removePatientRelative',
    middleware: [requirePermission('patient.edit')] as const,
    request: { params: relativeParamSchema },
    responses: {
      ...okJson(relativeRemoveResultSchema, 'Relative link removed'),
      ...relativeNotFound,
    },
  });

  app.openapi(removeRelativeRoute, async (c) => {
    const { id, relId } = c.req.valid('param');
    const row = await service.removeRelative(c, id, relId);
    if (!row) return c.json(fail('patient_relative.not_found', 'Relative link not found'), 404);
    return c.json(ok({ removed: true as const, id: row.id }), 200);
  });

  // ─── Patient emergency contacts (erkin) sub-resource ─────────────────────

  const listEmergencyContactsRoute = createRoute({
    method: 'get',
    path: '/{id}/emergency-contacts',
    tags: ['patients'],
    operationId: 'listPatientEmergencyContacts',
    // CLI-474 (L1): LIST (READ) — `patient.view` yetarli, `patient.edit` emas (relatives
    // list bilan bir xil qaror — quyidagi izohga qarang).
    middleware: [requirePermission('patient.view')] as const,
    request: { params: patientIdParamSchema },
    responses: okJson(z.array(emergencyContactDtoSchema), 'List of patient emergency contacts'),
  });

  app.openapi(listEmergencyContactsRoute, async (c) => {
    const { id } = c.req.valid('param');
    const rows = await service.listEmergencyContacts(c, id);
    const canViewPii = userHasPiiAccess(c);
    return c.json(ok(rows.map((r) => toEmergencyContactDto(r, { canViewPii }))), 200);
  });

  const addEmergencyContactRoute = createRoute({
    method: 'post',
    path: '/{id}/emergency-contacts',
    tags: ['patients'],
    operationId: 'addPatientEmergencyContact',
    middleware: [requirePermission('patient.edit')] as const,
    request: {
      params: patientIdParamSchema,
      body: { content: { 'application/json': { schema: addEmergencyContactSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(emergencyContactDtoSchema) } },
        description: 'Emergency contact created',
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
    },
  });

  app.openapi(addEmergencyContactRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const row = await service.addEmergencyContact(c, id, body);
      if (!row) throw new Error('Emergency contact creation failed');
      return c.json(ok(toEmergencyContactDto(row, { canViewPii: userHasPiiAccess(c) })), 201);
    } catch (e) {
      // CLI-421: cross-entity ownership mismatch (URL patientId) → 400.
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  const removeEmergencyContactRoute = createRoute({
    method: 'delete',
    path: '/{id}/emergency-contacts/{contactId}',
    tags: ['patients'],
    operationId: 'removePatientEmergencyContact',
    middleware: [requirePermission('patient.edit')] as const,
    request: { params: emergencyContactParamSchema },
    responses: {
      ...okJson(emergencyContactRemoveResultSchema, 'Emergency contact removed'),
      ...emergencyContactNotFound,
    },
  });

  app.openapi(removeEmergencyContactRoute, async (c) => {
    const { id, contactId } = c.req.valid('param');
    const row = await service.removeEmergencyContact(c, id, contactId);
    if (!row)
      return c.json(
        fail('patient_emergency_contact.not_found', 'Emergency contact not found'),
        404,
      );
    return c.json(ok({ removed: true as const, id: row.id }), 200);
  });

  return app;
};
