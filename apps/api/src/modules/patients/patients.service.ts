import { normalizePhone } from '@dental/core';
import {
  appointments,
  auditLog,
  cashierTransactions,
  medicalRecords,
  patientEmergencyContacts,
  patientImages,
  patientRelatives,
  patients,
  recalls,
  tenantSettings,
  treatmentPlans,
  treatmentStagePayments,
  treatmentStages,
  userAssignments,
  users,
  visitNotes,
} from '@dental/db-schema';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
} from 'drizzle-orm';
import type { Context } from 'hono';
import { getDb } from '../../db/scoped.ts';
import type { AuditLogger } from '../../lib/audit-logger.ts';
import { type BranchScope, loadBranchScope } from '../../lib/branch-scope.ts';
import { PatientDiscountExceedsMaxError, readMaxDiscountPercent } from '../../lib/discount.ts';
import {
  CrossEntityError,
  createOwnershipValidator,
  type OwnershipValidator,
} from '../../lib/ownership.ts';
import { presignedGetUrl } from '../../lib/s3.ts';
import { tashkentTodayString } from '../recalls/recalls.service.ts';
import type { NonPlanTransactionRow } from './patients.balance.ts';
import { computeNonPlanRemainder, computePatientBalance } from './patients.balance.ts';
import { parseImportRow } from './patients.import.ts';
import {
  maskPii,
  userCanViewAppointments,
  userCanViewBalance,
  userCanViewRecalls,
  userHasPiiAccess,
} from './patients.mask.ts';
import { normalizeOptionalPhone } from './patients.phone.ts';
import type {
  AddEmergencyContactInput,
  AddRelativeInput,
  CreatePatientInput,
  ImportPatientsInput,
  ImportPatientsResult,
  ListQuery,
  PatientDetailDto,
  PatientListItemDto,
  PatientRelativeView,
  UpdateMedicalRecordInput,
  UpdatePatientInput,
} from './patients.schema.ts';
import { buildPatientSearchFilter } from './patients.search.ts';

const PII_FIELDS = ['phone', 'phoneSecondary', 'passport', 'address'] as const;

/**
 * CLI-474 (L4/L5) — `addRelative` domen-validatsiya xatosi (o'z-o'ziga havola yoki
 * takroriy/reciprocal juftlik). `ownership.ts`dagi `CrossEntityError`dan farqli —
 * bu ikkala tomon ham HAQIQIY bemor, lekin ular orasidagi MUNOSABAT noto'g'ri
 * (queue.service.ts `QueueValidationError` bilan bir xil naqsh — routes try/catch
 * orqali map qilinadi).
 */
export class PatientRelativeConflictError extends Error {
  constructor(readonly code: 'self_link' | 'duplicate_link') {
    super(code);
    this.name = 'PatientRelativeConflictError';
  }
}

/** Qarzga kiruvchi reja statuslari — draft/presented/cancelled chiqariladi. */
const DEBT_PLAN_STATUSES = ['accepted', 'in_progress', 'completed'] as const;

const appointmentInScope = (scope: BranchScope) =>
  scope.kind === 'all'
    ? undefined
    : inArray(appointments.branchId, scope.kind === 'branches' ? scope.branchIds : []);

// task:fe-bemorlar
const unbookedVisitInScope = (db: ReturnType<typeof getDb>, scope: BranchScope) => {
  if (scope.kind === 'all') return undefined;
  if (scope.kind === 'none') return sql`false`;
  const assignments = and(
    eq(userAssignments.userId, visitNotes.doctorId),
    eq(userAssignments.tenantId, visitNotes.tenantId),
  );
  return or(
    exists(
      db
        .select({ id: userAssignments.id })
        .from(userAssignments)
        .where(
          and(
            assignments,
            or(
              isNull(userAssignments.branchId),
              inArray(userAssignments.branchId, scope.branchIds),
            ),
          ),
        ),
    ),
    notExists(db.select({ id: userAssignments.id }).from(userAssignments).where(assignments)),
  );
};

export const createPatientsService = (deps: {
  audit: AuditLogger;
  ownership?: OwnershipValidator;
  // CLI-474 (L7): bemor ro'yxatida no-show strike bayrog'i (grouped count).
  noShowStrike?: {
    activeCountForPatients: (c: Context, patientIds: string[]) => Promise<Map<string, number>>;
  };
}) => {
  const ownership = deps.ownership ?? createOwnershipValidator();

  /**
   * Bemorlar balansi — 3 ta guruhlangan aggregate (N+1 yo'q, fan-out yo'q).
   * `scope` berilsa faqat shu bemorlar; berilmasa tenant'dagi BARCHA bemorlar (FU-24:
   * «Qarzdorlar» filtri sahifalashdan oldin qarzdorlarni aniqlashi uchun). `balance > 0` = qarz.
   */
  async function computeBalances(
    db: ReturnType<typeof getDb>,
    scope?: string[],
  ): Promise<Map<string, number>> {
    const balanceById = new Map<string, number>();
    if (scope && scope.length === 0) return balanceById;
    const [costRows, allocRows, nonPlanOriginals] = await Promise.all([
      db
        .select({
          patientId: treatmentPlans.patientId,
          sum: sql<string>`COALESCE(SUM(${treatmentStages.cost}), 0)`,
        })
        .from(treatmentStages)
        .innerJoin(treatmentPlans, eq(treatmentStages.treatmentPlanId, treatmentPlans.id))
        .where(
          and(
            scope ? inArray(treatmentPlans.patientId, scope) : undefined,
            inArray(treatmentPlans.status, [...DEBT_PLAN_STATUSES]),
            // Qaror #24/#25 (CLI-184/221): qarz COST predikati — skipped chiqariladi
            // VA faqat acceptance='accepted' kiradi (proposed/rejected chiqariladi).
            // DIQQAT: faqat COST SUM filtrlangan — allocation SUM (pastda) FILTRLANMAYDI,
            // shunda skip/reject-after-pay to'lovi saqlanib, manfiy (kredit) balans chiqadi.
            ne(treatmentStages.status, 'skipped'),
            eq(treatmentStages.acceptance, 'accepted'),
          ),
        )
        .groupBy(treatmentPlans.patientId),
      db
        .select({
          patientId: treatmentPlans.patientId,
          sum: sql<string>`COALESCE(SUM(${treatmentStagePayments.amount}), 0)`,
        })
        .from(treatmentStagePayments)
        .innerJoin(treatmentStages, eq(treatmentStagePayments.stageId, treatmentStages.id))
        .innerJoin(treatmentPlans, eq(treatmentStages.treatmentPlanId, treatmentPlans.id))
        // CLI-416: allocation SUM plan-status bo'yicha FILTRLANMAYDI (C4 invariant,
        // cashier.billing.ts:62-72) — cancelled/draft planga to'langan pul kredit
        // sifatida saqlanishi kerak, aks holda per-plan balans bilan zid bo'ladi.
        .where(scope ? inArray(treatmentPlans.patientId, scope) : undefined)
        .groupBy(treatmentPlans.patientId),
      db
        .select({
          id: cashierTransactions.id,
          patientId: cashierTransactions.patientId,
          totalAmount: cashierTransactions.totalAmount,
          paidAmount: cashierTransactions.paidAmount,
        })
        .from(cashierTransactions)
        .where(
          and(
            scope
              ? inArray(cashierTransactions.patientId, scope)
              : isNotNull(cashierTransactions.patientId),
            eq(cashierTransactions.type, 'payment'),
            eq(cashierTransactions.status, 'completed'),
            isNull(cashierTransactions.treatmentPlanId),
          ),
        ),
    ]);

    const costById = new Map(costRows.map((r) => [r.patientId, Number(r.sum)]));
    const allocById = new Map(allocRows.map((r) => [r.patientId, Number(r.sum)]));

    // CLI-448: har original non-plan to'lovning refund'ini parentTransactionId
    // orqali topamiz (bitta qo'shimcha guruhlangan so'rov — N+1 emas).
    const originalIds = nonPlanOriginals.map((r) => r.id);
    const refundSumRows =
      originalIds.length > 0
        ? await db
            .select({
              parentTransactionId: cashierTransactions.parentTransactionId,
              sum: sql<string>`COALESCE(SUM(${cashierTransactions.paidAmount}), 0)`,
            })
            .from(cashierTransactions)
            .where(
              and(
                eq(cashierTransactions.type, 'refund'),
                inArray(cashierTransactions.parentTransactionId, originalIds),
              ),
            )
            .groupBy(cashierTransactions.parentTransactionId)
        : [];
    const refundedByParentId = new Map(
      refundSumRows.map((r) => [r.parentTransactionId as string, Number(r.sum)]),
    );

    const nonPlanRowsByPatientId = new Map<string, NonPlanTransactionRow[]>();
    for (const row of nonPlanOriginals) {
      const pid = row.patientId as string;
      const list = nonPlanRowsByPatientId.get(pid) ?? [];
      list.push({
        totalAmount: Number(row.totalAmount),
        paidAmount: Number(row.paidAmount),
        refundedSum: refundedByParentId.get(row.id) ?? 0,
      });
      nonPlanRowsByPatientId.set(pid, list);
    }

    const targetIds = scope ?? [
      ...new Set([...costById.keys(), ...allocById.keys(), ...nonPlanRowsByPatientId.keys()]),
    ];
    for (const id of targetIds) {
      const { balance } = computePatientBalance({
        stageCostSum: costById.get(id) ?? 0,
        allocationSum: allocById.get(id) ?? 0,
        nonPlanRemainder: computeNonPlanRemainder(nonPlanRowsByPatientId.get(id) ?? []),
      });
      balanceById.set(id, balance);
    }
    return balanceById;
  }

  async function allergiesFor(c: Context, ids: string[]) {
    const byId = new Map<string, PatientDetailDto['allergies']>();
    if (ids.length === 0) return byId;
    const rows = await getDb(c)
      .select({ patientId: medicalRecords.patientId, allergies: medicalRecords.allergies })
      .from(medicalRecords)
      .where(
        and(
          inArray(medicalRecords.patientId, ids),
          sql`jsonb_typeof(${medicalRecords.allergies}) = 'array'`,
        ),
      );
    for (const r of rows) {
      byId.set(
        r.patientId,
        (r.allergies ?? []).map(({ substance, severity }) => ({ substance, severity })),
      );
    }
    return byId;
  }

  async function list(c: Context, query: ListQuery) {
    const db = getDb(c);
    const offset = (query.page - 1) * query.pageSize;

    const filters = [];
    if (!query.archived) filters.push(isNull(patients.archivedAt));
    else filters.push(isNotNull(patients.archivedAt));

    // Ism: lotin↔kirill variantlar; telefon (kanonik, istalgan format) va passport
    // bo'yicha qidiruv FAQAT `patient.view_pii` bilan (PT-03 — maskalangan ustunlar
    // uchun qidiruv oracle bo'lmasin). `patients.search.ts`.
    const hasPii = userHasPiiAccess(c);
    const searchFilter = query.search
      ? buildPatientSearchFilter(query.search, { pii: hasPii })
      : undefined;
    if (searchFilter) filters.push(searchFilter);

    // FU-24: «Qarzdorlar» — qarzdorlar (balans > 0) avval butun tenant bo'yicha aniqlanadi,
    // keyin shu id'lar bilan sahifalanadi (meta.total ham filtrlangan bo'ladi).
    let debtBalances: Map<string, number> | undefined;
    if (query.debt) {
      const all = await computeBalances(db);
      debtBalances = new Map([...all].filter(([, balance]) => balance > 0));
      if (debtBalances.size === 0) {
        return { data: [], meta: { page: query.page, pageSize: query.pageSize, total: 0 } };
      }
      filters.push(inArray(patients.id, [...debtBalances.keys()]));
    }

    const dueRecalls = and(
      eq(recalls.status, 'pending'),
      lte(recalls.dueDate, tashkentTodayString()),
    );
    if (query.recall) {
      filters.push(
        inArray(
          patients.id,
          db.select({ patientId: recalls.patientId }).from(recalls).where(dueRecalls),
        ),
      );
    }

    const where = filters.length > 0 ? and(...filters) : undefined;

    const [rows, totalRows] = await Promise.all([
      db
        .select()
        .from(patients)
        .where(where)
        .orderBy(desc(patients.createdAt))
        .limit(query.pageSize)
        .offset(offset),
      db.select({ total: count() }).from(patients).where(where),
    ]);

    const ids = rows.map((r) => r.id);
    // Sahifa bemorlari uchun balans (3 ta guruhlangan aggregate, N+1 yo'q).
    // Debt filtri bo'lsa balans allaqachon hisoblangan (butun tenant bo'yicha).
    const balanceById = userCanViewBalance(c)
      ? (debtBalances ?? (await computeBalances(db, ids)))
      : null;

    // CLI-474 (L7): no-show strike flag — tenant threshold (0=o'chiq) + grouped
    // faol count (join-anchored).
    let strikeById = new Map<string, number>();
    let strikeThreshold = 0;
    if (deps.noShowStrike && ids.length > 0) {
      const [settingsRow] = await db
        .select({ t: tenantSettings.noShowStrikeThreshold })
        .from(tenantSettings)
        .limit(1);
      strikeThreshold = settingsRow?.t ?? 0;
      // UI-R6: `flags.noShows` chegara o'chiq (0) bo'lsa ham haqiqiy faol sonni ko'rsatadi;
      // `flagged` esa baribir faqat chegara > 0 bo'lganda.
      strikeById = await deps.noShowStrike.activeCountForPatients(c, ids);
    }

    const allergiesById = await allergiesFor(c, ids);

    // FU-24: «Keyingi tashrif» — har bemorning eng yaqin kelajak faol yozilishi (bitta
    // guruhlangan so'rov). Yozilish ma'lumoti `appointment.view`siz ochilmaydi → null.
    const nextApptById = new Map<string, Date>();
    const lastVisitById = new Map<string, Date>();
    if (ids.length > 0 && userCanViewAppointments(c)) {
      const scope = await loadBranchScope(c, 'appointment.view');
      const apptRows = await db
        .select({
          patientId: appointments.patientId,
          next: sql<Date | string>`MIN(${appointments.startTime})`,
        })
        .from(appointments)
        .where(
          and(
            inArray(appointments.patientId, ids),
            gte(appointments.startTime, new Date()),
            inArray(appointments.status, ['scheduled', 'confirmed', 'in_progress']),
            appointmentInScope(scope),
          ),
        )
        .groupBy(appointments.patientId);
      for (const r of apptRows) nextApptById.set(r.patientId, new Date(r.next));

      const [doneRows, noteRows] = await Promise.all([
        db
          .select({
            patientId: appointments.patientId,
            last: sql<Date | string>`MAX(${appointments.startTime})`,
          })
          .from(appointments)
          .where(
            and(
              inArray(appointments.patientId, ids),
              eq(appointments.status, 'completed'),
              appointmentInScope(scope),
            ),
          )
          .groupBy(appointments.patientId),
        db
          .select({
            patientId: visitNotes.patientId,
            last: sql<Date | string>`MAX(${visitNotes.visitDate})`,
          })
          .from(visitNotes)
          .leftJoin(appointments, eq(appointments.id, visitNotes.appointmentId))
          .where(
            and(
              inArray(visitNotes.patientId, ids),
              or(
                and(isNotNull(visitNotes.appointmentId), appointmentInScope(scope)),
                and(isNull(visitNotes.appointmentId), unbookedVisitInScope(db, scope)),
              ),
            ),
          )
          .groupBy(visitNotes.patientId),
      ]);
      for (const r of [...doneRows, ...noteRows]) {
        const last = new Date(r.last);
        const known = lastVisitById.get(r.patientId);
        if (!known || last > known) lastVisitById.set(r.patientId, last);
      }
    }

    const recallById = new Map<string, PatientListItemDto['recall']>();
    if (ids.length > 0 && userCanViewRecalls(c)) {
      const recallRows = await db
        .select({
          id: recalls.id,
          patientId: recalls.patientId,
          dueDate: recalls.dueDate,
          notes: recalls.notes,
        })
        .from(recalls)
        .where(and(inArray(recalls.patientId, ids), dueRecalls))
        .orderBy(asc(recalls.dueDate), asc(recalls.createdAt));
      for (const { patientId, ...recall } of recallRows) {
        if (!recallById.has(patientId)) recallById.set(patientId, recall);
      }
    }

    const masked = hasPii ? rows : rows.map(maskPii);
    const data = masked.map((p) => {
      const noShowStrikes = strikeById.get(p.id) ?? 0;
      return {
        ...p,
        balance: balanceById ? (balanceById.get(p.id) ?? 0) : null,
        nextAppointmentAt: nextApptById.get(p.id) ?? null,
        lastVisitAt: lastVisitById.get(p.id) ?? null,
        recall: recallById.get(p.id) ?? null,
        allergies: allergiesById.get(p.id) ?? [],
        noShowStrikes,
        flagged: strikeThreshold > 0 && noShowStrikes >= strikeThreshold,
      };
    });
    const total = totalRows[0]?.total ?? 0;

    // CLI-458: findById()dagi bilan bir xil sensitive-read audit, lekin bulk —
    // har row uchun alohida emas, bitta batch yozuv (N+1 audit yo'q).
    if (hasPii && rows.length > 0) {
      await deps.audit.record(c, {
        action: 'viewed_pii',
        resourceType: 'patient',
        resourceId: null,
        after: { count: rows.length, patientIds: rows.map((r) => r.id) },
      });
    }

    return { data, meta: { page: query.page, pageSize: query.pageSize, total } };
  }

  /** Bemor umumiy balansi — computed (saqlanmaydi). RLS tenant orqali filtrlaydi. */
  async function balanceFor(c: Context, patientId: string) {
    const db = getDb(c);

    const [costRow] = await db
      .select({ sum: sql<string>`COALESCE(SUM(${treatmentStages.cost}), 0)` })
      .from(treatmentStages)
      .innerJoin(treatmentPlans, eq(treatmentStages.treatmentPlanId, treatmentPlans.id))
      .where(
        and(
          eq(treatmentPlans.patientId, patientId),
          inArray(treatmentPlans.status, [...DEBT_PLAN_STATUSES]),
          // Qaror #24/#25 (CLI-184/221): qarz COST predikati — skipped chiqariladi VA
          // faqat acceptance='accepted' kiradi (allocation SUM esa FILTRLANMAYDI → kredit).
          ne(treatmentStages.status, 'skipped'),
          eq(treatmentStages.acceptance, 'accepted'),
        ),
      );

    const [allocRow] = await db
      .select({ sum: sql<string>`COALESCE(SUM(${treatmentStagePayments.amount}), 0)` })
      .from(treatmentStagePayments)
      .innerJoin(treatmentStages, eq(treatmentStagePayments.stageId, treatmentStages.id))
      .innerJoin(treatmentPlans, eq(treatmentStages.treatmentPlanId, treatmentPlans.id))
      // CLI-416: allocation SUM plan-status bo'yicha FILTRLANMAYDI (C4 invariant) —
      // cancelled/draft planga to'langan pul kredit sifatida saqlanadi.
      .where(eq(treatmentPlans.patientId, patientId));

    const nonPlanOriginals = await db
      .select({
        id: cashierTransactions.id,
        totalAmount: cashierTransactions.totalAmount,
        paidAmount: cashierTransactions.paidAmount,
      })
      .from(cashierTransactions)
      .where(
        and(
          eq(cashierTransactions.patientId, patientId),
          eq(cashierTransactions.type, 'payment'),
          eq(cashierTransactions.status, 'completed'),
          isNull(cashierTransactions.treatmentPlanId),
        ),
      );

    const originalIds = nonPlanOriginals.map((r) => r.id);
    const refundSumRows =
      originalIds.length > 0
        ? await db
            .select({
              parentTransactionId: cashierTransactions.parentTransactionId,
              sum: sql<string>`COALESCE(SUM(${cashierTransactions.paidAmount}), 0)`,
            })
            .from(cashierTransactions)
            .where(
              and(
                eq(cashierTransactions.type, 'refund'),
                inArray(cashierTransactions.parentTransactionId, originalIds),
              ),
            )
            .groupBy(cashierTransactions.parentTransactionId)
        : [];
    const refundedByParentId = new Map(
      refundSumRows.map((r) => [r.parentTransactionId as string, Number(r.sum)]),
    );

    const nonPlanRows: NonPlanTransactionRow[] = nonPlanOriginals.map((row) => ({
      totalAmount: Number(row.totalAmount),
      paidAmount: Number(row.paidAmount),
      refundedSum: refundedByParentId.get(row.id) ?? 0,
    }));

    return computePatientBalance({
      stageCostSum: Number(costRow?.sum ?? 0),
      allocationSum: Number(allocRow?.sum ?? 0),
      nonPlanRemainder: computeNonPlanRemainder(nonPlanRows),
    });
  }

  async function visitsFor(c: Context, patientId: string) {
    const db = getDb(c);
    const scope = await loadBranchScope(c, 'appointment.view');
    const [apptRows, noteRows] = await Promise.all([
      db
        .select({
          id: appointments.id,
          date: appointments.startTime,
          doctorName: users.fullName,
          status: appointments.status,
        })
        .from(appointments)
        .innerJoin(users, eq(users.id, appointments.doctorId))
        .where(and(eq(appointments.patientId, patientId), appointmentInScope(scope))),
      db
        .select({ id: visitNotes.id, date: visitNotes.visitDate, doctorName: users.fullName })
        .from(visitNotes)
        .innerJoin(users, eq(users.id, visitNotes.doctorId))
        .where(
          and(
            eq(visitNotes.patientId, patientId),
            isNull(visitNotes.appointmentId),
            unbookedVisitInScope(db, scope),
          ),
        ),
    ]);
    return [...apptRows, ...noteRows.map((n) => ({ ...n, status: 'completed' as const }))].sort(
      (a, b) => b.date.getTime() - a.date.getTime(),
    );
  }

  async function findById(c: Context, id: string) {
    const db = getDb(c);
    const [row] = await db.select().from(patients).where(eq(patients.id, id));
    if (!row) return null;

    const hasPii = userHasPiiAccess(c);

    // Sensitive read'ni audit log'ga yozish (faqat PII access bo'lsa)
    if (hasPii) {
      await deps.audit.record(c, {
        action: 'viewed_pii',
        resourceType: 'patient',
        resourceId: id,
      });
    }

    const allergies = (await allergiesFor(c, [id])).get(id) ?? [];
    return { ...(hasPii ? row : maskPii(row)), allergies };
  }

  /**
   * FT-04.3 (review): doimiy chegirma tenant chegarasidan (`max_discount_percent`, CLI-444 —
   * owner kassirlarni shu bilan cheklaydi) oshmasligi kerak. Yozuvdan OLDIN; `null` (tozalash)
   * har doim ruxsat.
   */
  async function assertDefaultDiscountWithinMax(c: Context, pct: number | null | undefined) {
    if (pct == null || pct <= 0) return;
    const maxPct = await readMaxDiscountPercent(getDb(c));
    if (pct > maxPct) throw new PatientDiscountExceedsMaxError(maxPct);
  }

  async function create(c: Context, input: CreatePatientInput) {
    const db = getDb(c);
    const tenantId = c.get('activeTenantId');
    if (!tenantId) throw new Error('No tenant context');
    await assertDefaultDiscountWithinMax(c, input.defaultDiscountPercent);

    return await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`);

      const [patient] = await tx
        .insert(patients)
        .values({
          tenantId,
          fullName: input.fullName,
          dateOfBirth: input.dateOfBirth ?? null,
          gender: input.gender ?? null,
          // Telefon HAR DOIM kanonik shaklda saqlanadi — telegram bemor linking
          // va telefon qidiruvi `+<raqamlar>` shaklini kutadi.
          phone: normalizeOptionalPhone(input.phone),
          phoneSecondary: normalizeOptionalPhone(input.phoneSecondary),
          passport: input.passport ?? null,
          address: input.address ?? null,
          notes: input.notes ?? null,
          tags: input.tags ?? [],
          source: input.source ?? null,
          insurance: input.insurance ?? null,
          allowEmergencyRecall: input.allowEmergencyRecall ?? false,
          defaultDiscountPercent:
            input.defaultDiscountPercent == null ? null : input.defaultDiscountPercent.toFixed(2),
        })
        .returning();

      if (!patient) throw new Error('Patient insert failed');

      // Avtomatik bo'sh medical record yaratish (1-to-1)
      await tx.insert(medicalRecords).values({
        tenantId,
        patientId: patient.id,
      });

      await deps.audit.record(c, {
        action: 'created',
        resourceType: 'patient',
        resourceId: patient.id,
        after: patient,
      });

      return patient;
    });
  }

  async function update(c: Context, id: string, input: UpdatePatientInput) {
    const db = getDb(c);
    const [before] = await db.select().from(patients).where(eq(patients.id, id));
    if (!before) return null;
    await assertDefaultDiscountWithinMax(c, input.defaultDiscountPercent);

    // CLI-455: explicit patch — kalit yo'q (`undefined`) bo'lsa ustunga tegmaydi,
    // `null` bo'lsa ustunni tozalaydi. Zod schema `.nullable()` bo'lgani uchun
    // ikkalasi runtime'da farqlanadi (`in`/`!== undefined` emas, oddiy tekshiruv
    // yetarli — JSON body'dan `undefined` qiymat hech qachon kelmaydi).
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.fullName !== undefined) patch.fullName = input.fullName;
    if (input.dateOfBirth !== undefined) patch.dateOfBirth = input.dateOfBirth;
    if (input.gender !== undefined) patch.gender = input.gender;
    // `null` — ustunni tozalash (PATCH semantikasi saqlanadi), qiymat bo'lsa
    // kanonik shaklga keltiriladi.
    if (input.phone !== undefined) {
      patch.phone = normalizeOptionalPhone(input.phone);
      // FX-41 (LA-22): telefon o'zgarsa — eski raqam egasi bilan bog'langan Telegram chat
      // bekor (chek/retsept PII eski egasiga ketmasin); yangi raqam egasi kontakt ulashadi.
      if (patch.phone !== before.phone) patch.telegramChatId = null;
    }
    if (input.phoneSecondary !== undefined)
      patch.phoneSecondary = normalizeOptionalPhone(input.phoneSecondary);
    if (input.passport !== undefined) patch.passport = input.passport;
    if (input.address !== undefined) patch.address = input.address;
    if (input.notes !== undefined) patch.notes = input.notes;
    if (input.tags !== undefined) patch.tags = input.tags;
    if (input.source !== undefined) patch.source = input.source;
    if (input.insurance !== undefined) patch.insurance = input.insurance;
    if (input.allowEmergencyRecall !== undefined)
      patch.allowEmergencyRecall = input.allowEmergencyRecall;
    if (input.defaultDiscountPercent !== undefined)
      patch.defaultDiscountPercent =
        input.defaultDiscountPercent === null ? null : input.defaultDiscountPercent.toFixed(2);

    const [updated] = await db.update(patients).set(patch).where(eq(patients.id, id)).returning();

    if (updated) {
      await deps.audit.record(c, {
        action: 'updated',
        resourceType: 'patient',
        resourceId: id,
        before,
        after: updated,
      });
    }

    // PT-01: javob findById/list bilan bir xil maskalash qoidasiga bo'ysunadi
    // (audit yozuvi esa HAQIQIY qiymat bilan yuqorida yozildi).
    return updated && !userHasPiiAccess(c) ? maskPii(updated) : updated;
  }

  /**
   * FT-06.2: bemor avatari. `imageId` — SHU bemorning `face_photo` qatori bo'lishi shart
   * (RLS bo'yicha boshqa tenant rasmi ko'rinmaydi → `not_found`; boshqa bemor / boshqa tur →
   * `mismatch`; ikkalasi CrossEntityError → route 400). `photo_url` — barqaror `/uploads/...`
   * serve URL (o'qish `patient_image.view` bilan uploads route'da himoyalangan). `null` —
   * avatar olib tashlanadi, rasm qatori `patient_images`da qoladi. Bemor yo'q → null.
   */
  async function setPhoto(c: Context, id: string, imageId: string | null) {
    const db = getDb(c);
    const [before] = await db.select().from(patients).where(eq(patients.id, id));
    if (!before) return null;

    let photoUrl: string | null = null;
    if (imageId) {
      const [img] = await db
        .select({
          id: patientImages.id,
          patientId: patientImages.patientId,
          type: patientImages.type,
          objectKey: patientImages.objectKey,
        })
        .from(patientImages)
        .where(eq(patientImages.id, imageId));
      if (!img) throw new CrossEntityError('patient_image', 'not_found');
      if (img.patientId !== id)
        throw new CrossEntityError('patient_image', 'mismatch', 'Image belongs to another patient');
      if (img.type !== 'face_photo')
        throw new CrossEntityError('patient_image', 'mismatch', 'Image type must be face_photo');
      photoUrl = await presignedGetUrl(img.objectKey);
    }

    const [updated] = await db
      .update(patients)
      .set({ photoUrl, updatedAt: new Date() })
      .where(eq(patients.id, id))
      .returning();
    if (!updated) return null;

    await deps.audit.record(c, {
      action: 'photo_updated',
      resourceType: 'patient',
      resourceId: id,
      before: { photoUrl: before.photoUrl },
      after: { photoUrl, imageId },
    });
    return userHasPiiAccess(c) ? updated : maskPii(updated);
  }

  /**
   * FX-41 (LA-22): xodim bemorning Telegram bog'lanishini uzadi (audit). Bemor yo'q
   * (yoki boshqa tenant — RLS) → null.
   */
  async function unlinkTelegram(c: Context, id: string) {
    const db = getDb(c);
    const [before] = await db
      .select({ id: patients.id, telegramChatId: patients.telegramChatId })
      .from(patients)
      .where(eq(patients.id, id));
    if (!before) return null;
    await db.update(patients).set({ telegramChatId: null }).where(eq(patients.id, id));
    await deps.audit.record(c, {
      action: 'telegram_unlinked',
      resourceType: 'patient',
      resourceId: id,
      before: { linked: before.telegramChatId !== null },
      after: { linked: false },
    });
    return { id: before.id };
  }

  /**
   * UI-R6: telefon dublikat tekshiruvi. Kanonik telefon (asosiy YOKI qo'shimcha raqam) bo'yicha
   * arxivlanmagan bemorlar; to'liq bo'lmagan/bo'sh raqam → bo'sh natija (qisman raqam
   * bo'yicha «topildi» noto'g'ri ogohlantirish bo'lardi). Faqat `id` + `fullName` — PII emas.
   */
  async function phoneCheck(c: Context, rawPhone: string) {
    const phone = normalizeOptionalPhone(rawPhone);
    if (!phone || phone.replace(/\D/g, '').length < 9) return { count: 0, matches: [] };
    const db = getDb(c);
    const where = and(
      isNull(patients.archivedAt),
      or(eq(patients.phone, phone), eq(patients.phoneSecondary, phone)),
    );
    // FU-23: `patient.view_pii`siz faqat son — ism (PII) sizib chiqmasin.
    if (!userHasPiiAccess(c)) {
      const [row] = await db.select({ n: count() }).from(patients).where(where);
      return { count: row?.n ?? 0, matches: [] };
    }
    const rows = await db
      .select({ id: patients.id, fullName: patients.fullName })
      .from(patients)
      .where(where)
      .orderBy(desc(patients.createdAt))
      .limit(5);
    return { count: rows.length, matches: rows };
  }

  /**
   * FU-24: Excel/CSV import. Har qator ALOHIDA tekshiriladi — xato qator butun importni
   * buzmaydi (`errors`), mavjud telefon (bazada YOKI faylning oldingi qatorida) yangi bemor
   * yaratmaydi (`skipped_duplicate`). `dryRun` hisoblaydi, lekin yozmaydi. Bitta audit yozuvi
   * (soni bilan) — har bemor uchun alohida emas.
   */
  async function importPatients(
    c: Context,
    input: ImportPatientsInput,
  ): Promise<ImportPatientsResult> {
    const db = getDb(c);
    const tenantId = c.get('activeTenantId');
    if (!tenantId) throw new Error('No tenant context');
    const dryRun = input.dryRun === true;

    type Prepared = {
      row: number;
      value: typeof patients.$inferInsert;
    };
    const results: ImportPatientsResult['results'] = [];
    const prepared: Prepared[] = [];

    // 1) Qator darajasidagi tekshiruv (xom → kanonik).
    for (const [i, raw] of input.rows.entries()) {
      const parsed = parseImportRow(raw);
      if (!parsed.ok) {
        results.push({ row: i + 1, status: 'error', code: parsed.code });
        continue;
      }
      prepared.push({ row: i + 1, value: { ...parsed.value, tenantId } });
    }

    // 2) Bazadagi mavjud telefonlar (arxivlanganlar ham — arxivdagi bemorni qayta yaratmaymiz).
    const phones = [
      ...new Set(
        prepared
          .flatMap((p) => [p.value.phone, p.value.phoneSecondary])
          .filter((v): v is string => !!v),
      ),
    ];
    const existing = new Set<string>();
    for (let i = 0; i < phones.length; i += 500) {
      const chunk = phones.slice(i, i + 500);
      const rows = await db
        .select({ phone: patients.phone, phoneSecondary: patients.phoneSecondary })
        .from(patients)
        .where(or(inArray(patients.phone, chunk), inArray(patients.phoneSecondary, chunk)));
      for (const r of rows) {
        if (r.phone) existing.add(r.phone);
        if (r.phoneSecondary) existing.add(r.phoneSecondary);
      }
    }

    // 3) Dublikatlarni ajratish (bazada yoki faylning oldingi qabul qilingan qatorida).
    const seen = new Set<string>();
    const toInsert: Prepared[] = [];
    for (const p of prepared) {
      const mine = [p.value.phone, p.value.phoneSecondary].filter((v): v is string => !!v);
      if (mine.some((ph) => existing.has(ph) || seen.has(ph))) {
        results.push({ row: p.row, status: 'skipped_duplicate' });
        continue;
      }
      for (const ph of mine) seen.add(ph);
      toInsert.push(p);
      results.push({ row: p.row, status: 'created' });
    }

    if (!dryRun && toInsert.length > 0) {
      for (let i = 0; i < toInsert.length; i += 200) {
        const chunk = toInsert.slice(i, i + 200);
        const inserted = await db
          .insert(patients)
          .values(chunk.map((p) => p.value))
          .returning({ id: patients.id });
        // Avtomatik bo'sh medical record (create() bilan bir xil 1-to-1 invariant).
        await db
          .insert(medicalRecords)
          .values(inserted.map((p) => ({ tenantId, patientId: p.id })));
      }
    }

    results.sort((a, b) => a.row - b.row);
    const summary = {
      dryRun,
      created: toInsert.length,
      skippedDuplicate: results.filter((r) => r.status === 'skipped_duplicate').length,
      errorCount: results.filter((r) => r.status === 'error').length,
      results,
    };

    if (!dryRun) {
      await deps.audit.record(c, {
        action: 'imported',
        resourceType: 'patient',
        resourceId: null,
        after: {
          rows: input.rows.length,
          created: summary.created,
          skippedDuplicate: summary.skippedDuplicate,
          errors: summary.errorCount,
        },
      });
    }
    return summary;
  }

  /** Arxivlash (soft delete) */
  async function archive(c: Context, id: string) {
    const db = getDb(c);
    const [before] = await db.select().from(patients).where(eq(patients.id, id));
    if (!before) return null;

    const [updated] = await db
      .update(patients)
      .set({ archivedAt: new Date() })
      .where(eq(patients.id, id))
      .returning();

    if (updated) {
      await deps.audit.record(c, {
        action: 'archived',
        resourceType: 'patient',
        resourceId: id,
        before,
        after: { archivedAt: updated.archivedAt },
      });
    }

    return updated;
  }

  // ===== Medical records =====

  async function getMedicalRecord(c: Context, patientId: string) {
    const db = getDb(c);
    const [record] = await db
      .select()
      .from(medicalRecords)
      .where(eq(medicalRecords.patientId, patientId));

    if (record) {
      await deps.audit.record(c, {
        action: 'viewed',
        resourceType: 'medical_record',
        resourceId: record.id,
      });
    }

    return record ?? null;
  }

  async function updateMedicalRecord(
    c: Context,
    patientId: string,
    input: UpdateMedicalRecordInput,
  ) {
    const db = getDb(c);
    const user = c.get('user');

    const [before] = await db
      .select()
      .from(medicalRecords)
      .where(eq(medicalRecords.patientId, patientId));
    if (!before) return null;

    const [updated] = await db
      .update(medicalRecords)
      .set({
        ...input,
        lastUpdatedBy: user?.id ?? null,
        updatedAt: new Date(),
      })
      .where(eq(medicalRecords.id, before.id))
      .returning();

    if (updated) {
      await deps.audit.record(c, {
        action: 'updated',
        resourceType: 'medical_record',
        resourceId: updated.id,
        before,
        after: updated,
      });
    }

    return updated;
  }

  /**
   * Anamnezni tasdiqlash (UI-D2): shifokor "o'zgarish yo'q — tasdiqlash" bosadi.
   * Faqat `confirmedAt`/`confirmedBy` yoziladi (anamnez matni o'zgarmaydi) va audit
   * `confirmed` (`updated` EMAS — tarix/diff ro'yxatini bo'sh yozuv bilan to'ldirmaydi).
   */
  async function confirmMedicalRecord(c: Context, patientId: string) {
    const db = getDb(c);
    const user = c.get('user');

    const [before] = await db
      .select()
      .from(medicalRecords)
      .where(eq(medicalRecords.patientId, patientId));
    if (!before) return null;

    const [updated] = await db
      .update(medicalRecords)
      .set({ confirmedAt: new Date(), confirmedBy: user?.id ?? null })
      .where(eq(medicalRecords.id, before.id))
      .returning();

    if (updated) {
      await deps.audit.record(c, {
        action: 'confirmed',
        resourceType: 'medical_record',
        resourceId: updated.id,
        before: { confirmedAt: before.confirmedAt, confirmedBy: before.confirmedBy },
        after: { confirmedAt: updated.confirmedAt, confirmedBy: updated.confirmedBy },
      });
    }

    return updated ?? null;
  }

  /**
   * Medical record o'zgarishlar tarixi (V2-7) — audit_log'dan o'qiladi
   * (updateMedicalRecord har o'zgarishda before/after yozadi). Yangi jadval shart emas.
   * RLS audit_log'ni tenant bo'yicha filtrlaydi.
   */
  async function medicalRecordHistory(c: Context, patientId: string) {
    const db = getDb(c);
    const [record] = await db
      .select()
      .from(medicalRecords)
      .where(eq(medicalRecords.patientId, patientId));
    if (!record) return [];

    // CLI-439: getMedicalRecord() bilan bir xil sensitive-read audit —
    // medical_record.view bilan gate qilingan boshqa o'qish ham yoziladi.
    await deps.audit.record(c, {
      action: 'viewed',
      resourceType: 'medical_record',
      resourceId: record.id,
    });

    return db
      .select({
        id: auditLog.id,
        changedAt: auditLog.createdAt,
        changedById: auditLog.userId,
        changedByName: users.fullName,
        before: auditLog.before,
        after: auditLog.after,
      })
      .from(auditLog)
      .leftJoin(users, eq(auditLog.userId, users.id))
      .where(
        and(
          eq(auditLog.resourceType, 'medical_record'),
          eq(auditLog.resourceId, record.id),
          eq(auditLog.action, 'updated'),
        ),
      )
      .orderBy(desc(auditLog.createdAt));
  }

  // ===== Patient relatives (oila) sub-resource =====

  /**
   * Bemor qarindoshlari — link row har ikki yo'nalishda topiladi
   * (`patientId = X OR relativePatientId = X`). Har row uchun "boshqa" bemor
   * va yo'nalish qaytariladi. RLS tenant orqali filtrlaydi.
   */
  async function listRelatives(c: Context, patientId: string): Promise<PatientRelativeView[]> {
    const db = getDb(c);

    const links = await db
      .select()
      .from(patientRelatives)
      .where(
        or(
          eq(patientRelatives.patientId, patientId),
          eq(patientRelatives.relativePatientId, patientId),
        ),
      )
      .orderBy(desc(patientRelatives.createdAt));

    if (links.length === 0) return [];

    // Har link uchun "boshqa" bemor id'sini yig'ib, ismlarni bitta query bilan olamiz
    const otherIds = links.map((l) =>
      l.patientId === patientId ? l.relativePatientId : l.patientId,
    );
    const nameRows = await db
      .select({ id: patients.id, fullName: patients.fullName })
      .from(patients)
      .where(inArray(patients.id, otherIds));
    const nameById = new Map(nameRows.map((r) => [r.id, r.fullName]));

    return links.map((l) => {
      const otherId = l.patientId === patientId ? l.relativePatientId : l.patientId;
      const direction: 'outgoing' | 'incoming' =
        l.patientId === patientId ? 'outgoing' : 'incoming';
      return {
        id: l.id,
        relativePatient: { id: otherId, fullName: nameById.get(otherId) ?? '' },
        relationship: l.relationship,
        direction,
      };
    });
  }

  async function addRelative(c: Context, patientId: string, input: AddRelativeInput) {
    const db = getDb(c);
    const tenantId = c.get('activeTenantId');
    if (!tenantId) throw new Error('No tenant context');

    // CLI-474 (L4): o'z-o'ziga havola — arzon input tekshiruvi, DB'ga tegmasdan
    // birinchi bo'lib rad etiladi.
    if (input.relativePatientId === patientId) {
      throw new PatientRelativeConflictError('self_link');
    }

    // CLI-421: cross-entity ownership — ikkala tomon ham shu tenant'ga tegishli
    // haqiqiy bemor ekanini tekshiramiz (avval FK constraint'ga tayanardi — xom
    // 500 o'rniga toza CrossEntityError → routes 400).
    await ownership.assertPatientExists(c, patientId);
    await ownership.assertPatientExists(c, input.relativePatientId);

    // CLI-474 (L5): unique constraint (patient_id, relative_patient_id) faqat AYNAN
    // bir xil yo'nalishni bloklaydi — reciprocal (B→A, A→B mavjud bo'lganda) alohida
    // qator sifatida yozilaverardi. Ikkala yo'nalishni ham oldindan tekshiramiz —
    // shu bilan bir vaqtda aynan bir xil yo'nalishdagi takror ham xom Postgres unique
    // violation (500) o'rniga toza PatientRelativeConflictError (409) qaytaradi.
    const [existing] = await db
      .select({ id: patientRelatives.id })
      .from(patientRelatives)
      .where(
        or(
          and(
            eq(patientRelatives.patientId, patientId),
            eq(patientRelatives.relativePatientId, input.relativePatientId),
          ),
          and(
            eq(patientRelatives.patientId, input.relativePatientId),
            eq(patientRelatives.relativePatientId, patientId),
          ),
        ),
      )
      .limit(1);
    if (existing) {
      throw new PatientRelativeConflictError('duplicate_link');
    }

    const [link] = await db
      .insert(patientRelatives)
      .values({
        tenantId,
        patientId,
        relativePatientId: input.relativePatientId,
        relationship: input.relationship,
      })
      .returning();

    if (link) {
      await deps.audit.record(c, {
        action: 'created',
        resourceType: 'patient_relative',
        resourceId: link.id,
        after: link,
      });
    }

    return link ?? null;
  }

  async function removeRelative(c: Context, patientId: string, relId: string) {
    const db = getDb(c);

    // Link har ikki yo'nalishdan ko'rinadi (outgoing/incoming), shuning uchun
    // o'chirish ham :id bemor link'ning istalgan tomonida bo'lsa ruxsat.
    const [deleted] = await db
      .delete(patientRelatives)
      .where(
        and(
          eq(patientRelatives.id, relId),
          or(
            eq(patientRelatives.patientId, patientId),
            eq(patientRelatives.relativePatientId, patientId),
          ),
        ),
      )
      .returning();

    if (deleted) {
      await deps.audit.record(c, {
        action: 'deleted',
        resourceType: 'patient_relative',
        resourceId: relId,
        before: deleted,
      });
    }

    return deleted ?? null;
  }

  // ===== Patient emergency contacts (erkin) sub-resource =====

  /** Bemorning erkin emergency kontaktlari (isPrimary avval, keyin yangi). */
  async function listEmergencyContacts(c: Context, patientId: string) {
    const db = getDb(c);
    return db
      .select()
      .from(patientEmergencyContacts)
      .where(eq(patientEmergencyContacts.patientId, patientId))
      .orderBy(desc(patientEmergencyContacts.isPrimary), desc(patientEmergencyContacts.createdAt));
  }

  async function addEmergencyContact(
    c: Context,
    patientId: string,
    input: AddEmergencyContactInput,
  ) {
    const db = getDb(c);
    const tenantId = c.get('activeTenantId');
    if (!tenantId) throw new Error('No tenant context');

    // CLI-421: cross-entity ownership — URL patientId shu tenant'ga tegishli
    // haqiqiy bemor ekanini tekshiramiz.
    await ownership.assertPatientExists(c, patientId);

    const isPrimary = input.isPrimary ?? false;

    // CLI-463: isPrimary=true bo'lsa, shu bemorning boshqa contact'larini AVVAL
    // demote qilamiz (bitta tranzaksiya ichida) — bir nechta contact bir vaqtda
    // primary bo'lib qolmasligi uchun (listEmergencyContacts bitta-primary
    // semantikasini nazarda tutadi, `isPrimary DESC` tartib).
    const [contact] = isPrimary
      ? await db.transaction(async (tx) => {
          await tx.execute(sql`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`);
          await tx
            .update(patientEmergencyContacts)
            .set({ isPrimary: false })
            .where(
              and(
                eq(patientEmergencyContacts.patientId, patientId),
                eq(patientEmergencyContacts.isPrimary, true),
              ),
            );
          return tx
            .insert(patientEmergencyContacts)
            .values({
              tenantId,
              patientId,
              name: input.name,
              // Ustun NOT NULL, schema regex kamida 9 raqam talab qiladi —
              // `normalizePhone` hech qachon bo'sh satr qaytarmaydi.
              phone: normalizePhone(input.phone),
              relationship: input.relationship ?? null,
              isPrimary: true,
            })
            .returning();
        })
      : await db
          .insert(patientEmergencyContacts)
          .values({
            tenantId,
            patientId,
            name: input.name,
            phone: normalizePhone(input.phone),
            relationship: input.relationship ?? null,
            isPrimary: false,
          })
          .returning();

    if (contact) {
      await deps.audit.record(c, {
        action: 'created',
        resourceType: 'patient_emergency_contact',
        resourceId: contact.id,
        after: contact,
      });
    }

    return contact ?? null;
  }

  async function removeEmergencyContact(c: Context, patientId: string, contactId: string) {
    const db = getDb(c);

    const [deleted] = await db
      .delete(patientEmergencyContacts)
      .where(
        and(
          eq(patientEmergencyContacts.id, contactId),
          eq(patientEmergencyContacts.patientId, patientId),
        ),
      )
      .returning();

    if (deleted) {
      await deps.audit.record(c, {
        action: 'deleted',
        resourceType: 'patient_emergency_contact',
        resourceId: contactId,
        before: deleted,
      });
    }

    return deleted ?? null;
  }

  return {
    list,
    phoneCheck,
    importPatients,
    findById,
    balanceFor,
    visitsFor,
    create,
    update,
    archive,
    unlinkTelegram,
    setPhoto,
    getMedicalRecord,
    updateMedicalRecord,
    confirmMedicalRecord,
    medicalRecordHistory,
    listRelatives,
    addRelative,
    removeRelative,
    listEmergencyContacts,
    addEmergencyContact,
    removeEmergencyContact,
  };
};

export type PatientsService = ReturnType<typeof createPatientsService>;
export { PII_FIELDS };
