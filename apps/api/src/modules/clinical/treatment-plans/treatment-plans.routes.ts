import { fail, ok } from '@dental/core';
import { createRoute, OpenAPIHono } from '@hono/zod-openapi';
import type { AuditLogger } from '../../../lib/audit-logger.ts';
import { requireModuleInDesktop } from '../../../lib/license-middleware.ts';
import { apiResponseSchema, errorResponseSchema, okJson } from '../../../lib/openapi.ts';
import { CrossEntityError, OnBehalfForbiddenError } from '../../../lib/ownership.ts';
import { requirePermission } from '../../../middleware/require-permission.ts';
import { toPlanDto, toPlanWithStagesDto, toStageDto } from './treatment-plans.mapper.ts';
import {
  completedWorkDtoSchema,
  consentSchema,
  createStageSchema,
  createTreatmentPlanSchema,
  listPlansQuerySchema,
  planIdParamSchema,
  recordCompletedWorkSchema,
  stageIdParamSchema,
  treatmentPlanDtoSchema,
  treatmentPlanEstimateDtoSchema,
  treatmentPlanListResponseDtoSchema,
  treatmentPlanWithStagesDtoSchema,
  treatmentStageDtoSchema,
  updateStageSchema,
  updateTreatmentPlanSchema,
} from './treatment-plans.schema.ts';
// CLI-114: list endi har planning stage'larini nested qaytaradi (N+1 oldini olish).
import {
  ConsentInvalidError,
  ConsentLockedError,
  ConsentRequiredError,
  createTreatmentPlansService,
  PlanDoctorMismatchError,
  PlanNotActiveForWorkError,
  PlanStagesLockedError,
  type PriceLookup,
  type RecallStageHook,
  StageLockedError,
  type StageStockHook,
  type ToothChartStageHook,
  VisitNoteNotLinkableError,
} from './treatment-plans.service.ts';
import { InvalidTransitionError, StagePriceRequiredError } from './treatment-plans.transitions.ts';

/** Standart 404 — plan not found */
const planNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Treatment plan not found',
  },
};

/** Standart 404 — stage not found */
const stageNotFound = {
  404: {
    content: { 'application/json': { schema: errorResponseSchema } },
    description: 'Treatment stage not found',
  },
};

export const treatmentPlansRoutes = (deps: {
  audit: AuditLogger;
  recall?: RecallStageHook;
  priceLookup?: PriceLookup;
  /** CLI-488: bosqich completed → odontogramma auto-update (createTreatmentPlansService'ga forward). */
  toothChart?: ToothChartStageHook;
  /** FX-60: plan ekranidan completed → BOM ombor chiqimi (createTreatmentPlansService'ga forward). */
  deductStageStock?: StageStockHook;
}) => {
  const app = new OpenAPIHono();
  const service = createTreatmentPlansService(deps);

  // ─── GET /treatment-plans — list ───────────────────────────────────────────

  const listRoute = createRoute({
    method: 'get',
    path: '/treatment-plans',
    tags: ['treatment-plans'],
    operationId: 'listTreatmentPlans',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.view'),
    ] as const,
    request: {
      query: listPlansQuerySchema,
    },
    responses: okJson(
      treatmentPlanListResponseDtoSchema,
      'Paginated treatment plans (tenant-wide or patient-filtered) with nested stages',
    ),
  });

  app.openapi(listRoute, async (c) => {
    const query = c.req.valid('query');
    const { data, meta } = await service.listPlans(c, query);
    return c.json(ok({ data: data.map(toPlanWithStagesDto), meta }), 200);
  });

  // ─── POST /treatment-plans — create ───────────────────────────────────────

  const createRoute_ = createRoute({
    method: 'post',
    path: '/treatment-plans',
    tags: ['treatment-plans'],
    operationId: 'createTreatmentPlan',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      body: { content: { 'application/json': { schema: createTreatmentPlanSchema } } },
    },
    responses: {
      201: {
        content: {
          'application/json': { schema: apiResponseSchema(treatmentPlanWithStagesDtoSchema) },
        },
        description: 'Treatment plan created',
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

  app.openapi(createRoute_, async (c) => {
    const body = c.req.valid('json');
    try {
      const plan = await service.createPlan(c, body);
      return c.json(ok(toPlanWithStagesDto(plan)), 201);
    } catch (e) {
      // L12: cross-entity ownership mismatch → 400 (noto'g'ri havola, resource emas).
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  // ─── GET /treatment-plans/{id} — get by id ─────────────────────────────────

  const getRoute = createRoute({
    method: 'get',
    path: '/treatment-plans/{id}',
    tags: ['treatment-plans'],
    operationId: 'getTreatmentPlan',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.view'),
    ] as const,
    request: {
      params: planIdParamSchema,
    },
    responses: {
      ...okJson(treatmentPlanWithStagesDtoSchema, 'Treatment plan with stages'),
      ...planNotFound,
    },
  });

  app.openapi(getRoute, async (c) => {
    const { id } = c.req.valid('param');
    const plan = await service.getPlan(c, id);
    if (!plan) return c.json(fail('plan.not_found', 'Plan not found'), 404);
    return c.json(ok(toPlanWithStagesDto(plan)), 200);
  });

  // ─── POST /treatment-plans/{id}/stages — FT-01 bosqich qo'shish ──────────────

  const addStageRoute = createRoute({
    method: 'post',
    path: '/treatment-plans/{id}/stages',
    tags: ['treatment-plans'],
    operationId: 'addTreatmentStage',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      params: planIdParamSchema,
      body: { content: { 'application/json': { schema: createStageSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(treatmentStageDtoSchema) } },
        description: 'Stage added to the plan (pending, proposed)',
      },
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Validation error or invalid service reference',
      },
      409: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Plan is completed or cancelled',
      },
      ...planNotFound,
    },
  });

  app.openapi(addStageRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const stage = await service.addStage(c, id, body);
      if (!stage) return c.json(fail('plan.not_found', 'Plan not found'), 404);
      return c.json(ok(toStageDto(stage)), 201);
    } catch (e) {
      if (e instanceof PlanStagesLockedError) {
        return c.json(fail('plan.locked', e.message), 409);
      }
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  // ─── POST /treatment-plans/completed-work — FT-01.2 «Bajarilgan ishni yozish» ──

  const completedWorkRoute = createRoute({
    method: 'post',
    path: '/treatment-plans/completed-work',
    tags: ['treatment-plans'],
    operationId: 'recordCompletedWork',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      body: { content: { 'application/json': { schema: recordCompletedWorkSchema } } },
    },
    responses: {
      201: {
        content: { 'application/json': { schema: apiResponseSchema(completedWorkDtoSchema) } },
        description:
          'Completed stage(s) recorded on the current plan (or an auto «Bajarilgan ishlar» plan)',
      },
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Validation error or invalid patient/plan/service reference',
      },
      403: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Forbidden (incl. recording on behalf of another doctor)',
      },
      409: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description:
          'Plan is not active (draft/presented) or is completed/cancelled; visit note is signed or already linked to a stage',
      },
    },
  });

  app.openapi(completedWorkRoute, async (c) => {
    const body = c.req.valid('json');
    try {
      const result = await service.recordCompletedWork(c, body);
      return c.json(
        ok({
          planId: result.planId,
          planCreated: result.planCreated,
          stages: result.stages.map(toStageDto),
        }),
        201,
      );
    } catch (e) {
      // Faqat INSERT'dan OLDIN otiladigan xatolar ushlanadi (4xx COMMIT — yarim yozuv yo'q).
      if (e instanceof PlanStagesLockedError) {
        return c.json(fail('plan.locked', e.message), 409);
      }
      if (e instanceof PlanNotActiveForWorkError) {
        return c.json(fail('plan.not_active', e.message), 409);
      }
      if (e instanceof StagePriceRequiredError) {
        return c.json(fail('stage.price_required', e.message), 400);
      }
      if (e instanceof PlanDoctorMismatchError) {
        return c.json(fail('plan.doctor_mismatch', e.message), 409);
      }
      if (e instanceof VisitNoteNotLinkableError) {
        return c.json(fail(`visit_note.${e.reason}`, e.message), 409);
      }
      if (e instanceof OnBehalfForbiddenError) {
        return c.json(fail('medical_record.on_behalf_forbidden', e.message), 403);
      }
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  // ─── GET /treatment-plans/{id}/estimate — C6 computed smeta ────────────────

  const estimateRoute = createRoute({
    method: 'get',
    path: '/treatment-plans/{id}/estimate',
    tags: ['treatment-plans'],
    operationId: 'getTreatmentPlanEstimate',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.view'),
    ] as const,
    request: {
      params: planIdParamSchema,
    },
    responses: {
      ...okJson(treatmentPlanEstimateDtoSchema, 'Treatment plan estimate breakdown'),
      ...planNotFound,
    },
  });

  app.openapi(estimateRoute, async (c) => {
    const { id } = c.req.valid('param');
    const est = await service.estimate(c, id);
    if (!est) return c.json(fail('plan.not_found', 'Plan not found'), 404);
    return c.json(ok(est), 200);
  });

  // ─── PATCH /treatment-plans/{id} — update ─────────────────────────────────

  const updatePlanRoute = createRoute({
    method: 'patch',
    path: '/treatment-plans/{id}',
    tags: ['treatment-plans'],
    operationId: 'updateTreatmentPlan',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      params: planIdParamSchema,
      body: { content: { 'application/json': { schema: updateTreatmentPlanSchema } } },
    },
    responses: {
      ...okJson(treatmentPlanDtoSchema, 'Updated treatment plan'),
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Invalid transition or consent required',
      },
      ...planNotFound,
    },
  });

  app.openapi(updatePlanRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const plan = await service.updatePlan(c, id, body);
      if (!plan) return c.json(fail('plan.not_found', 'Plan not found'), 404);
      return c.json(ok(toPlanDto(plan)), 200);
    } catch (e) {
      if (e instanceof InvalidTransitionError) {
        return c.json(fail('plan.invalid_transition', e.message), 400);
      }
      if (e instanceof ConsentRequiredError) {
        return c.json(fail('plan.consent_required', e.message), 400);
      }
      throw e;
    }
  });

  // ─── POST /treatment-plans/{id}/consent — CLI-461 consent linkage (to'liq bog'lash) ──

  const consentRoute = createRoute({
    method: 'post',
    path: '/treatment-plans/{id}/consent',
    tags: ['treatment-plans'],
    operationId: 'signTreatmentPlanConsent',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      params: planIdParamSchema,
      body: { content: { 'application/json': { schema: consentSchema } } },
    },
    responses: {
      ...okJson(treatmentPlanDtoSchema, 'Consent recorded'),
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Validation error',
      },
      409: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Plan in progress/completed/cancelled — consent is locked',
      },
      ...planNotFound,
    },
  });

  app.openapi(consentRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const plan = await service.setConsent(c, id, body);
      if (!plan) return c.json(fail('plan.not_found', 'Plan not found'), 404);
      return c.json(ok(toPlanDto(plan)), 200);
    } catch (e) {
      // CLI-461: consentFormId mavjud emas/boshqa bemorga tegishli/noto'g'ri
      // turdagi/muddati o'tgan → 400 (bo'sh/mazmunsiz consent bilan link bo'lmaydi).
      if (e instanceof ConsentInvalidError) {
        return c.json(fail('plan.consent_invalid', e.message), 400);
      }
      // FX-61: terminal/bajarilayotgan planda qayta bog'lash — 409.
      if (e instanceof ConsentLockedError) {
        return c.json(fail('plan.consent_locked', e.message), 409);
      }
      throw e;
    }
  });

  // ─── PATCH /treatment-stages/{id} — update stage ──────────────────────────

  const updateStageRoute = createRoute({
    method: 'patch',
    path: '/treatment-stages/{id}',
    tags: ['treatment-plans'],
    operationId: 'updateTreatmentStage',
    middleware: [
      requireModuleInDesktop('clinical'),
      requirePermission('medical_record.edit'),
    ] as const,
    request: {
      params: stageIdParamSchema,
      body: { content: { 'application/json': { schema: updateStageSchema } } },
    },
    responses: {
      ...okJson(treatmentStageDtoSchema, 'Updated treatment stage'),
      400: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Invalid stage transition',
      },
      409: {
        content: { 'application/json': { schema: errorResponseSchema } },
        description: 'Stage content locked (not pending or has payment allocations)',
      },
      ...stageNotFound,
    },
  });

  app.openapi(updateStageRoute, async (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    try {
      const stage = await service.updateStage(c, id, body);
      if (!stage) return c.json(fail('stage.not_found', 'Stage not found'), 404);
      return c.json(ok(toStageDto(stage)), 200);
    } catch (e) {
      if (e instanceof InvalidTransitionError) {
        return c.json(fail('stage.invalid_transition', e.message), 400);
      }
      if (e instanceof StagePriceRequiredError) {
        return c.json(fail('stage.price_required', e.message), 400);
      }
      if (e instanceof StageLockedError) {
        return c.json(fail('stage.locked', e.message), 409);
      }
      // CLI-487: lab-order linkage cross-entity mismatch → 400 (noto'g'ri havola).
      if (e instanceof CrossEntityError) {
        return c.json(fail(`ownership.${e.reason}`, e.message), 400);
      }
      throw e;
    }
  });

  return app;
};
