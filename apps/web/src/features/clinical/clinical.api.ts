import {
  type AddTreatmentStageBody,
  addTreatmentStage,
  type CreateLabOrderInput,
  type CreatePrescriptionInput,
  type CreateTemplateInput,
  type CreateToothChartInput,
  type CreateTreatmentPlanInput,
  type CreateVisitNoteInput,
  createConsentTemplate,
  createLabOrder,
  createPrescription,
  createToothChart,
  createTreatmentPlan,
  createVisitNote,
  deletePatientImage,
  getLabOrder,
  getLatestToothChart,
  getPatient,
  getService,
  getTreatmentPlanEstimate,
  getVisitNote,
  type LabOrderStatus,
  type ListLabOrdersParams,
  type ListTreatmentPlansParams,
  listAppointments,
  listConsentForms,
  listConsentTemplates,
  listDiagnoses,
  listLabOrders,
  listPatientImages,
  listPrescriptions,
  listServices,
  listToothCharts,
  listTreatmentPlans,
  listVisitNotes,
  listVisitNoteTemplates,
  type RecordCompletedWorkBody,
  recordCompletedWork,
  type ServiceWithPrices,
  type SignFormInput,
  type SignTreatmentPlanConsentBody,
  signConsentForm,
  signTreatmentPlanConsent,
  signVisitNote,
  type ToothState,
  type TreatmentStageAcceptance,
  type TreatmentStageStatus,
  type UpdateTreatmentPlanBodyStatus,
  type UpdateVisitNoteInput,
  updateLabOrder,
  updateTreatmentPlan,
  updateTreatmentStage,
  updateVisitNote,
} from '@dental/api-client';
import { notifications } from '@mantine/notifications';
import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { cashierKeys } from '@/features/cashier/cashier.keys.ts';
import { patientKeys } from '@/features/patients/patients.keys.ts';
import { recallKeys } from '@/features/recalls/recalls.keys.ts';
import { stockKeys } from '@/features/stock/stock.keys.ts';
import { api } from '@/lib/api.ts';
import { apiErrorMessage } from '@/lib/api-error-message.ts';
import { i18n } from '@/lib/i18n.ts';
import { lookupKeys } from '@/lib/lookup-keys.ts';
import { handleLicenseBlock } from '@/lib/query-client.ts';
import { serverAllergyConflict } from './allergy-guard';
import { clinicalKeys } from './clinical.keys';
import type { VisitNoteView } from './clinical.types';
import type { LabOrderCreateExtras } from './components/lab-orders/lab-order.helpers';

const HOUR = 1000 * 60 * 60;

// ===== DS7: tenant-wide list patient-ism hal qilish =====
/**
 * Tenant-wide ro'yxatlarda bemor ismini hal qiladi. Backend list javobi faqat
 * `patientId` beradi → joriy sahifadagi NOYOB id'lar uchun `getPatient` (cached +
 * deduped, sahifa hajmi bilan chegaralangan; boshqa sahifalarni qamramaydi).
 * `patient.view` YO'Q rollar uchun `enabled=false` → 403 bo'lmaydi, cell id-fallback'ga
 * tushadi. `patientKeys.raw` keshini patients feature bilan bo'lishadi (qayta so'rovsiz).
 */
export function usePatientNames(ids: string[], enabled: boolean): Map<string, string> {
  const unique = Array.from(new Set(ids));
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: patientKeys.raw(id),
      queryFn: () => getPatient(id).then((r) => r.data),
      enabled: enabled && !!id,
      staleTime: HOUR,
    })),
  });
  const map = new Map<string, string>();
  unique.forEach((id, i) => {
    const name = results[i]?.data?.fullName;
    if (name) map.set(id, name);
  });
  return map;
}

// ===== A: odontogram =====
export function useLatestToothChart(patientId: string) {
  return useQuery({
    queryKey: clinicalKeys.toothChartLatest(patientId),
    queryFn: () => getLatestToothChart(patientId).then((r) => r.data),
  });
}

// CLI-191: barcha snapshot'lar (states bilan) — tarix ko'rgichi uchun.
export function useToothChartHistory(patientId: string) {
  return useQuery({
    queryKey: clinicalKeys.toothCharts(patientId),
    queryFn: () => listToothCharts(patientId).then((r) => r.data),
  });
}

export function useCreateToothChart(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateToothChartInput) => createToothChart(body).then((r) => r.data),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothChartLatest(patientId) });
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothCharts(patientId) });
    },
  });
}

// ===== A: treatment plans =====
export function useTreatmentPlans(patientId: string) {
  return useQuery({
    queryKey: clinicalKeys.plans(patientId),
    // DS7: list javobi endi `{ data, meta }` (paginated) — bemor tab'i faqat qatorlarni ko'rsatadi.
    queryFn: () => listTreatmentPlans({ patientId }).then((r) => r.data.data),
  });
}

/**
 * DS7: tenant-wide davolash rejalari (barcha bemorlar). `status` server-side filtr,
 * pagination `meta` orqali. Javob `{ data, meta }` (paginated envelope).
 */
export function useTreatmentPlansList(params: ListTreatmentPlansParams) {
  return useQuery({
    queryKey: clinicalKeys.plansList(params),
    queryFn: () => listTreatmentPlans(params).then((r) => r.data),
  });
}

export function useCreatePlan(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTreatmentPlanInput) => createTreatmentPlan(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: clinicalKeys.plans(patientId) }),
  });
}

/**
 * FT-01.3 (CF-11): odontogrammadan joriy rejaga bosqich(lar) qo'shish —
 * `POST /treatment-plans/{id}/stages`. Bir nechta tish = bir nechta bosqich, KETMA-KET
 * yuboriladi (backend reja qatorini qulflaydi; `sequence` tartibi tanlov tartibiga mos).
 * Reja summasi va smetasi o'zgaradi — reja/balans/kassa va smeta keshlari yangilanadi.
 */
export function useAddPlanStages(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ planId, stages }: { planId: string; stages: AddTreatmentStageBody[] }) => {
      const out = [];
      for (const stage of stages) out.push((await addTreatmentStage(planId, stage)).data);
      return out;
    },
    // Qisman muvaffaqiyatda ham (2-bosqichda xato) qo'shilganlari ko'rinsin.
    onSettled: (_d, _e, { planId }) => {
      invalidatePlanFinancials(qc, patientId);
      void qc.invalidateQueries({ queryKey: clinicalKeys.planEstimate(planId) });
    },
  });
}

// CLI-188: davolash reja bosqichi uchun xizmat katalogi (lookup — cache bo'lishiladi).
export function useServiceCatalog(enabled = true) {
  return useQuery({
    enabled,
    queryKey: lookupKeys.services(),
    queryFn: () => listServices().then((r) => r.data),
    staleTime: HOUR,
  });
}

/**
 * Xizmat narxini imperativ (one-shot) oladi — bosqichga xizmat tanlanganda
 * cost'ni avto-to'ldirish uchun. Detail prices cache'lanadi.
 */
export function fetchServicePrices(qc: QueryClient, id: string): Promise<ServiceWithPrices> {
  return qc.fetchQuery({
    queryKey: ['services', 'detail', id],
    queryFn: () => getService(id).then((r) => r.data),
  });
}

export function useUpdateStage(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TreatmentStageStatus }) =>
      updateTreatmentStage(id, { status }).then((r) => r.data),
    // CLI-436: bosqich status o'zgarsa (masalan `completed`) smeta (estimate) + recall ro'yxati
    // ham o'zgaradi — ularni ham invalidate qilamiz (aks holda 30s stale balans/paid).
    onSuccess: (stage) => {
      invalidatePlanFinancials(qc, patientId);
      void qc.invalidateQueries({ queryKey: clinicalKeys.planEstimate(stage.treatmentPlanId) });
      void qc.invalidateQueries({ queryKey: recallKeys.patient(patientId) });
      // FX-62: `completed` backendda odontogramma snapshot'ini avto yaratadi — keshni yangilamasak
      // eski qoralamadan saqlash shu snapshot'ni last-write-wins bilan ustiga yozadi.
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothChartLatest(patientId) });
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothCharts(patientId) });
    },
  });
}

/**
 * FT-01.2 (CF-12) «Bajarilgan ishni yozish»: darhol `completed` bosqich (joriy yoki avto
 * «Bajarilgan ishlar» rejasi). Backend odontogramma snapshot + recall + reja qarzini
 * yaratadi — reja/balans/kassa, odontogramma, recall va (bog'langan bo'lsa) vizit keshlari
 * yangilanadi.
 */
export function useRecordCompletedWork(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Omit<RecordCompletedWorkBody, 'patientId'>) =>
      recordCompletedWork({ ...body, patientId }).then((r) => r.data),
    onSuccess: (_d, body) => {
      invalidatePlanFinancials(qc, patientId);
      void qc.invalidateQueries({ queryKey: recallKeys.patient(patientId) });
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothChartLatest(patientId) });
      void qc.invalidateQueries({ queryKey: clinicalKeys.toothCharts(patientId) });
      if (body.visitNoteId) {
        void qc.invalidateQueries({ queryKey: clinicalKeys.visitNote(body.visitNoteId) });
        void qc.invalidateQueries({ queryKey: clinicalKeys.visitNotes(patientId) });
      }
    },
  });
}

/** FX-27: bosqichning natijaviy tish holatini belgilash (`null` — odontogrammaga tegmaydi). */
export function useUpdateStageResultingState(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      resultingToothState,
    }: {
      id: string;
      resultingToothState: ToothState | null;
    }) => updateTreatmentStage(id, { resultingToothState }).then((r) => r.data),
    onSuccess: () => invalidatePlanFinancials(qc, patientId),
  });
}

// CLI-223/224: smeta (estimate) — bemorga taqdim qilish + balans yakuniy manbasi.
export function useTreatmentPlanEstimate(planId: string, enabled = true) {
  return useQuery({
    queryKey: clinicalKeys.planEstimate(planId),
    queryFn: () => getTreatmentPlanEstimate(planId).then((r) => r.data),
    enabled,
  });
}

/**
 * CLI-224: bosqich qabul/rad qilish (acceptance — status'dan alohida o'q).
 * Qabul qilingach bosqich qarzga kiradi (Qaror #24/#25) → smeta + balanslarni yangilaymiz.
 * Plan-estimate keshini ham bekor qilamiz; planId stage javobidan olinadi.
 */
export function useUpdateStageAcceptance(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, acceptance }: { id: string; acceptance: TreatmentStageAcceptance }) =>
      updateTreatmentStage(id, { acceptance }).then((r) => r.data),
    onSuccess: (stage) => {
      invalidatePlanFinancials(qc, patientId);
      void qc.invalidateQueries({ queryKey: clinicalKeys.planEstimate(stage.treatmentPlanId) });
    },
  });
}

/**
 * CLI-224: "Hammasini qabul qilish" — keng tarqalgan holat (bemor butun rejaga rozi).
 * Faqat `proposed` bosqichlar yuboriladi (guard 400 oldini olish). allSettled — qisman
 * muvaffaqiyat ham bekor qilishni triggerlaydi; chaqiruvchi rad etilganlarni xabar beradi.
 */
export function useAcceptAllStages(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (stageIds: string[]) => {
      const results = await Promise.allSettled(
        stageIds.map((id) => updateTreatmentStage(id, { acceptance: 'accepted' })),
      );
      const rejected = results.filter((r) => r.status === 'rejected').length;
      // planId — fulfilled javobdan (barcha stage bitta rejaga tegishli).
      const fulfilled = results.find((r) => r.status === 'fulfilled');
      const planId =
        fulfilled?.status === 'fulfilled' ? fulfilled.value.data.treatmentPlanId : null;
      return { total: stageIds.length, rejected, planId };
    },
    onSuccess: ({ planId }) => {
      invalidatePlanFinancials(qc, patientId);
      if (planId) void qc.invalidateQueries({ queryKey: clinicalKeys.planEstimate(planId) });
    },
  });
}

/** CLI-224: reja status o'tishi (presented/accepted/...); accept consent'ga bog'liq (guard 400). */
export function useUpdatePlanStatus(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: UpdateTreatmentPlanBodyStatus }) =>
      updateTreatmentPlan(id, { status }).then((r) => r.data),
    // CLI-436: plan status o'zgarsa (masalan `accepted`) smeta ham o'zgaradi — planId
    // argumentдан olib `planEstimate`ni invalidate qilamiz.
    onSuccess: (_data, { id }) => {
      invalidatePlanFinancials(qc, patientId);
      void qc.invalidateQueries({ queryKey: clinicalKeys.planEstimate(id) });
    },
  });
}

/** CLI-224: reja rozilik (consent) imzosi — present→accept'ni ochadi. */
export function useSignPlanConsent(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: SignTreatmentPlanConsentBody }) =>
      signTreatmentPlanConsent(id, body).then((r) => r.data),
    onSuccess: () => invalidatePlanFinancials(qc, patientId),
  });
}

/**
 * Reja moliyaviy ko'rinishini bekor qiladi: plan list (stage'lar nested) + bemor balansi
 * (boshqa feature, faqat kalit massivi → scope'da) + kassa reja balansi.
 */
function invalidatePlanFinancials(qc: QueryClient, patientId: string) {
  void qc.invalidateQueries({ queryKey: clinicalKeys.plans(patientId) });
  void qc.invalidateQueries({ queryKey: patientKeys.balance(patientId) });
  void qc.invalidateQueries({ queryKey: patientKeys.lists });
  void qc.invalidateQueries({ queryKey: cashierKeys.all });
}

// ===== A: visit notes =====
export function useVisitNotes(patientId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: clinicalKeys.visitNotes(patientId),
    queryFn: () => listVisitNotes({ patientId }).then((r) => r.data),
  });
}

export function useCreateVisitNote(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateVisitNoteInput) => createVisitNote(body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: clinicalKeys.visitNotes(patientId) });
      // FX-14: qoralama bosqichni `in_progress` qiladi.
      qc.invalidateQueries({ queryKey: clinicalKeys.plans(patientId) });
      // FX-166: BOM bo'yicha avto-chiqim ombor qoldig'i va bugungi jurnalni o'zgartiradi.
      qc.invalidateQueries({ queryKey: stockKeys.all });
    },
  });
}

// CLI-447: vizit yozuvini tahrirlash (PATCH) — performedServices o'zgarsa backend
// stock reconcile'ni (CLI-445) trigger qiladi. Stock/plan invalidatsiya ham kerak.
export function useUpdateVisitNote(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateVisitNoteInput }) =>
      updateVisitNote(id, body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: clinicalKeys.visitNotes(patientId) });
      qc.invalidateQueries({ queryKey: ['clinical', 'visit-note'] });
      // stageId completion / performedServices reconcile plan+stock holatiga ta'sir qiladi.
      qc.invalidateQueries({ queryKey: clinicalKeys.plans(patientId) });
      qc.invalidateQueries({ queryKey: stockKeys.all }); // FX-166: reconcile qoldiqni o'zgartiradi
    },
  });
}

// ===== UI-D4: vizit yozuvi sahifasi =====
export function useVisitNote(id: string | undefined) {
  return useQuery({
    queryKey: clinicalKeys.visitNote(id ?? ''),
    queryFn: () => getVisitNote(id as string).then((r) => r.data as VisitNoteView),
    enabled: !!id,
  });
}

/** CL-12: vizit shablonlari (backend tayyor) — sahifa sarlavhasidagi «Shablon» tanlagichi. */
export function useVisitNoteTemplates() {
  return useQuery({
    queryKey: clinicalKeys.visitNoteTemplates(),
    queryFn: () => listVisitNoteTemplates().then((r) => r.data),
    staleTime: HOUR,
  });
}

/** «Imzolash» — `POST /visit-notes/{id}/sign`. */
export function useSignVisitNote(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => signVisitNote(id).then((r) => r.data as VisitNoteView),
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: clinicalKeys.visitNotes(patientId) });
      qc.invalidateQueries({ queryKey: clinicalKeys.visitNote(id) });
      // FX-14: imzo bosqichni yopadi (recall, odontogramma) — reja/bosqich ro'yxati yangilanadi.
      qc.invalidateQueries({ queryKey: clinicalKeys.plans(patientId) });
    },
  });
}

/** Tanlangan xizmatlarning joriy narxi (filial bo'yicha, `validTo` yo'q) — qulflangan, faqat ko'rsatish. */
export function useServicePrices(ids: string[], branchId: string | null) {
  const unique = Array.from(new Set(ids));
  const results = useQueries({
    queries: unique.map((id) => ({
      queryKey: ['services', 'detail', id],
      queryFn: () => getService(id).then((r) => r.data),
      staleTime: HOUR,
    })),
  });
  const map = new Map<string, number>();
  unique.forEach((id, i) => {
    const prices = results[i]?.data?.prices ?? [];
    const active = prices.filter((p) => p.validTo === null);
    const pick = active.find((p) => p.branchId === branchId) ?? active[0];
    if (pick) map.set(id, Number(pick.price));
  });
  return map;
}

/** `search` — server tomonida nom (uz/ru) + sinonim + kod, harf xatosiga chidamli qidiruv (UI-D3). */
export function useDiagnoses(search?: string) {
  const term = search?.trim() || undefined;
  return useQuery({
    queryKey: clinicalKeys.diagnoses(term),
    queryFn: () => listDiagnoses(term ? { search: term } : undefined).then((r) => r.data),
    staleTime: HOUR,
    placeholderData: keepPreviousData,
  });
}

export function usePatientAppointments(patientId: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: clinicalKeys.appointmentsForPatient(patientId),
    queryFn: () => listAppointments({ patientId }).then((r) => r.data),
  });
}

// ===== B: prescriptions =====
export function usePrescriptions(patientId: string) {
  return useQuery({
    queryKey: clinicalKeys.prescriptions(patientId),
    queryFn: () => listPrescriptions({ patientId }).then((r) => r.data),
  });
}

export function useCreatePrescription(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePrescriptionInput) => createPrescription(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: clinicalKeys.prescriptions(patientId) }),
    // FX-22: allergiya 409 — UI kritik oyna ko'rsatadi (qizil toast kerak emas); qolgan
    // xatolar uchun global default (query-client) bilan bir xil toast.
    onError: (error) => {
      if (serverAllergyConflict(error) || handleLicenseBlock(error)) return;
      notifications.show({
        color: 'red',
        title: i18n.t('common.error'),
        message: apiErrorMessage(error),
      });
    },
  });
}

// ===== B: lab orders =====
export function useLabOrders(patientId: string) {
  return useQuery({
    queryKey: clinicalKeys.labOrders(patientId),
    // DS7: list javobi endi `{ data, meta }` (paginated).
    queryFn: () => listLabOrders({ patientId }).then((r) => r.data.data),
  });
}

/**
 * DS7: tenant-wide laboratoriya buyurtmalari (barcha bemorlar). `status` server-side
 * filtr, pagination `meta` orqali. Javob `{ data, meta }`.
 */
export function useLabOrdersList(params: ListLabOrdersParams) {
  return useQuery({
    queryKey: clinicalKeys.labOrdersList(params),
    queryFn: () => listLabOrders(params).then((r) => r.data),
  });
}

/**
 * UI-D5: yangi buyurtmada `shade` + `dueDate` majburiy (kontrakt regeneratsiyasigacha tip
 * kengaytma — `LabOrderCreateExtras`), remake — `remakeOfId` + `remakeReason` juftligi.
 */
export function useCreateLabOrder(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateLabOrderInput & LabOrderCreateExtras) =>
      createLabOrder(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: clinicalKeys.labOrders(patientId) }),
  });
}

/** Bitta buyurtma (`/lab-orders/:id` sahifasi) — `lab_order.view`. */
export function useLabOrder(id: string) {
  return useQuery({
    queryKey: clinicalKeys.labOrder(id),
    queryFn: () => getLabOrder(id).then((r) => r.data),
    enabled: !!id,
  });
}

export function useUpdateLabOrderStatus(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: LabOrderStatus }) =>
      updateLabOrder(id, { status }).then((r) => r.data),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: clinicalKeys.labOrders(patientId) });
      qc.invalidateQueries({ queryKey: clinicalKeys.labOrder(v.id) });
    },
  });
}

// ===== B: consent =====
export function useConsentForms(patientId: string, opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: clinicalKeys.consentForms(patientId),
    queryFn: () => listConsentForms({ patientId }).then((r) => r.data),
    enabled: opts?.enabled ?? true,
  });
}

export function useConsentTemplates() {
  return useQuery({
    queryKey: clinicalKeys.consentTemplates(),
    queryFn: () => listConsentTemplates().then((r) => r.data),
  });
}

export function useSignConsent(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SignFormInput) => signConsentForm(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: clinicalKeys.consentForms(patientId) }),
  });
}

export function useCreateConsentTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTemplateInput) => createConsentTemplate(body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: clinicalKeys.consentTemplates() }),
  });
}

// ===== C: images =====
export function usePatientImages(patientId: string, visitNoteId?: string) {
  return useQuery({
    queryKey: clinicalKeys.images(patientId, visitNoteId),
    queryFn: () =>
      listPatientImages(patientId, visitNoteId ? { visitNoteId } : undefined).then((r) => r.data),
  });
}

/** FT-01.4 (CF-10): tish tarixi — `GET /patients/{id}/images?tooth=NN`. */
export function usePatientToothImages(patientId: string, tooth: number, enabled = true) {
  return useQuery({
    enabled,
    queryKey: clinicalKeys.toothImages(patientId, tooth),
    queryFn: () => listPatientImages(patientId, { tooth }).then((r) => r.data),
  });
}

export function useUploadPatientImage(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (form: FormData) => api.patientImages.upload(form),
    // Prefiks bo'yicha invalidatsiya — barcha (filtered/all) image query'lari.
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clinical', 'images', patientId] }),
  });
}

export function useDeletePatientImage(patientId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePatientImage(id).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clinical', 'images', patientId] }),
  });
}

// ─── Standalone aggregate views (patientId filtrisiz) ──────────────────────

export function useAllTreatmentPlans() {
  return useQuery({
    queryKey: clinicalKeys.allPlans(),
    queryFn: () => listTreatmentPlans().then((r) => r.data),
  });
}

export function useAllLabOrders() {
  return useQuery({
    queryKey: clinicalKeys.allLabOrders(),
    queryFn: () => listLabOrders().then((r) => r.data),
  });
}

export function useAllPrescriptions() {
  return useQuery({
    queryKey: clinicalKeys.allPrescriptions(),
    queryFn: () => listPrescriptions().then((r) => r.data),
  });
}
