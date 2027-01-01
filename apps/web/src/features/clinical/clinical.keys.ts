import type {
  LabOrderStatus,
  ListLabOrdersParams,
  ListTreatmentPlansParams,
} from '@dental/api-client';

export const clinicalKeys = {
  all: ['clinical'] as const,
  // A — odontogram
  toothChartLatest: (patientId: string) => ['clinical', 'tooth-chart-latest', patientId] as const,
  toothCharts: (patientId: string) => ['clinical', 'tooth-charts', patientId] as const,
  // A — treatment plans
  plans: (patientId: string) => ['clinical', 'plans', patientId] as const,
  // DS7 — tenant-wide paginated lists
  plansList: (params: ListTreatmentPlansParams) => ['clinical', 'plans-list', params] as const,
  labOrdersList: (params: ListLabOrdersParams) => ['clinical', 'lab-orders-list', params] as const,
  planDetail: (planId: string) => ['clinical', 'plan-detail', planId] as const,
  planEstimates: () => ['clinical', 'plan-estimate'] as const,
  planEstimate: (planId: string) => ['clinical', 'plan-estimate', planId] as const,
  // A — visit notes
  visitNotes: (patientId: string) => ['clinical', 'visit-notes', patientId] as const,
  diagnoses: (search?: string) =>
    search ? (['clinical', 'diagnoses', search] as const) : (['clinical', 'diagnoses'] as const),
  visitNote: (id: string) => ['clinical', 'visit-note', id] as const,
  visitNoteTemplates: () => ['clinical', 'visit-note-templates'] as const,
  appointmentsForPatient: (patientId: string) =>
    ['clinical', 'appointments-for-patient', patientId] as const,
  // B — prescriptions / lab orders / consent
  prescriptions: (patientId: string) => ['clinical', 'prescriptions', patientId] as const,
  labOrders: (patientId: string, status?: LabOrderStatus) =>
    ['clinical', 'lab-orders', patientId, status ?? null] as const,
  labOrder: (id: string) => ['clinical', 'lab-order', id] as const,
  labOrderDoctors: () => ['clinical', 'lab-order-doctors'] as const,
  labOrderFiles: (labOrderId: string) => ['clinical', 'lab-order-files', labOrderId] as const,
  // Lab Hub (W2): ulanish holati, katalog, buyurtma yozishmasi.
  labHubStatus: () => ['clinical', 'lab-hub', 'status'] as const,
  labHubLabs: () => ['clinical', 'lab-hub', 'labs'] as const,
  labHubMessages: (labOrderId: string) => ['clinical', 'lab-hub', 'messages', labOrderId] as const,
  consentForms: (patientId: string) => ['clinical', 'consent-forms', patientId] as const,
  consentTemplates: () => ['clinical', 'consent-templates'] as const,
  // C — images
  images: (patientId: string, visitNoteId?: string) =>
    ['clinical', 'images', patientId, visitNoteId ?? 'all'] as const,
  // FT-01.4: tish tarixi — `['clinical','images',patientId]` prefiksi ostida (yuklash/o'chirish invalidatsiyasi).
  toothImages: (patientId: string, tooth: number) =>
    ['clinical', 'images', patientId, 'tooth', tooth] as const,
  // standalone aggregate views (patientId yo'q)
  allPlans: () => ['clinical', 'plans-all'] as const,
  allLabOrders: () => ['clinical', 'lab-orders-all'] as const,
  allPrescriptions: () => ['clinical', 'prescriptions-all'] as const,
};
