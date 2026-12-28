import type {
  ConsentForm,
  Diagnosis,
  LabOrderStatus,
  LabOrderType,
  PatientImageType,
  PrescriptionItem,
  ToothState,
  ToothSurface,
  TreatmentPlanStatus,
  TreatmentStageAcceptance,
  TreatmentStageStatus,
} from '@dental/api-client';
import type { StatusPillProps } from '@dental/ui';

export type Tone = NonNullable<StatusPillProps['status']>;

// ===== A: Odontogram =====
export type ToothStateMap = Map<number, ToothState>;

// UI-D3: odontogram draft — tish+yuza+holat+tashxis qatorlari (bitta tishga BIR NECHTA tashxis).
export type ToothEntry = {
  toothNumber: number;
  surface: ToothSurface;
  state: ToothState;
  diagnosisId: string | null;
};

/** Bir tishdagi bir xil (holat, tashxis) qatorlari yuzalari bilan guruhlangan (chip uchun). */
export type ToothEntryGroup = {
  key: string;
  state: ToothState;
  diagnosisId: string | null;
  surfaces: ToothSurface[];
};

/** Odontogram katagi uchun yig'ma ko'rinish. */
export type ToothDisplay = {
  state: ToothState;
  surfaceStates: Partial<Record<ToothSurface, ToothState>>;
};

/** «Tish N tarixi» qatori. */
export type ToothHistoryRow = {
  chartId: string;
  createdAt: string;
  state: ToothState;
  diagnosisId: string | null;
  surfaces: ToothSurface[];
};

/** FT-01.4 (CF-10): «Tarix» tabi — shu tishli bosqich (reja nomi, holat, sana, narx). */
export type ToothStageRow = {
  stageId: string;
  planId: string;
  planTitle: string;
  planStatus: TreatmentPlanStatus;
  serviceName: string;
  status: TreatmentStageStatus;
  /** Bajarilgan sana, aks holda reja yaratilgan sana (ISO). */
  date: string;
  cost: string;
};

// ===== A: Treatment plan =====
export type PlanCardVM = {
  id: string;
  title: string;
  status: TreatmentPlanStatus;
  statusTone: Tone;
  statusLabelKey: string;
  totalCostText: string; // formatlangan UZS raqam (i18n-free; valyuta suffiks komponentda)
  totalVisits: number;
};

// ===== DS7: tenant-wide list rows =====
export type PlanListRowVM = {
  id: string;
  patientId: string;
  title: string;
  status: TreatmentPlanStatus;
  statusTone: Tone;
  statusLabelKey: string;
  totalCostText: string;
  totalVisits: number;
  updatedAtText: string;
};

export type LabOrderListRowVM = {
  id: string;
  patientId: string;
  orderNumber: number | null;
  labName: string;
  orderType: LabOrderType;
  typeLabelKey: string;
  status: LabOrderStatus;
  statusTone: Tone;
  statusLabelKey: string;
  costText: string | null;
  currency: string;
  expectedDateText: string | null;
};

export type StageAction = 'accept' | 'start' | 'done' | 'price' | 'tooth' | 'reject' | 'remove';

export type StageRowVM = {
  id: string;
  sequence: number;
  serviceName: string;
  toothNumbers: number[];
  costText: string;
  dateText: string | null;
  status: TreatmentStageStatus;
  statusTone: Tone;
  statusLabelKey: string;
  acceptance: TreatmentStageAcceptance;
  acceptanceTone: Tone;
  acceptanceLabelKey: string;
};

// ===== A: Treatment plan estimate (smeta — CLI-223/224) =====
export type EstimateStageVM = {
  id: string;
  serviceName: string;
  costText: string;
  /** FT-04.3: chegirmagacha narx — faqat bosqichda chegirma bo'lsa (aks holda null). */
  listPriceText: string | null;
  /** FT-04.3: bosqich chegirma foizi (snapshot); yo'q — null. */
  discountPercent: number | null;
  statusLabelKey: string;
  statusTone: Tone;
  acceptanceLabelKey: string;
  acceptanceTone: Tone;
  paidText: string | null;
  debtEligible: boolean;
};

export type EstimateVM = {
  planId: string;
  stages: EstimateStageVM[];
  totalProposedText: string;
  totalAcceptedText: string;
  totalCostText: string;
  totalPaidText: string | null;
  balanceText: string | null;
  balance: number | null;
};

// ===== A: Visit note =====
export type VisitNoteVM = {
  id: string;
  visitDateText: string;
  subjective: string | null;
  objective: string | null;
  /** diagnoz teglari: label (komponent uchun tayyor: "code — name") */
  diagnoses: string[];
  plan: string | null;
  freeNotes: string | null;
};

export type DiagnosisOptionVM = { value: string; label: string };

// ===== B: Prescription =====
export type PrescriptionItemVM = {
  medicationName: string;
  dosage: string;
  frequency: string;
  durationDays: number | null;
  instructions: string | null;
};

export type PrescriptionVM = {
  id: string;
  issuedDateText: string;
  diagnosis: string | null;
  items: PrescriptionItemVM[];
  notes: string | null;
};

// ===== B: Lab order =====
export type LabOrderItemVM = {
  description: string;
  toothNumbers: number[];
  material: string | null;
  shade: string | null;
  quantity: number | null;
};

export type LabOrderVM = {
  id: string;
  labName: string;
  orderType: LabOrderType;
  typeLabelKey: string;
  status: LabOrderStatus;
  statusTone: Tone;
  statusLabelKey: string;
  costText: string | null; // null bo'lsa ko'rsatilmaydi
  currency: string;
  items: LabOrderItemVM[];
  sentDateText: string | null;
  expectedDateText: string | null;
  deliveredDateText: string | null;
};

// ===== B: Consent =====
export type ConsentFormVM = {
  id: string;
  title: string;
  type: ConsentForm['type'];
  typeLabelKey: string;
  languageUpper: string;
  signedAtText: string;
  signerName: string | null;
  bodyPreview: string;
  // CLI-461: treatment-plan accept gate consent tanlagichi (PlanCard) shu ikkalasini
  // ishlatadi — faqat "isValid" formalarni tanlash uchun ko'rsatadi.
  isPerpetual: boolean;
  expiryText: string | null; // null = muddatsiz YOKI expiresAt yo'q
  isValid: boolean; // isPerpetual YOKI expiresAt > hozir
};

// ===== C: Image =====
export type PatientImageVM = {
  id: string;
  type: PatientImageType;
  typeLabelKey: string;
  url: string;
  isImage: boolean;
  displayTitle: string;
  originalFilename: string;
  sizeLabel: string;
  toothNumbers: number[];
  takenDate: string | null;
  createdAt: string;
  contentType: string;
  description: string | null;
};

// Lokal re-export (mapper imzolari uchun)
export type { Diagnosis, PrescriptionItem, ToothState, ToothSurface };

// ===== UI-D4: vizit yozuvi sahifasi =====
// Backend (UI-D4) `signedAt/signedBy/metadata` va `allergyOverrides/nextVisit` qo'shdi;
// generated api-client keyingi `generate:contract`da yangilanadi — shu paytgacha tiplar
// shu yerda kengaytiriladi (keyin ortiqcha bo'lib qoladi, lekin mos keladi).
export type NextVisit = 'none' | '2w' | '6m';
export type AllergyOverride = { drug: string; group: string; allergen: string; reason: string };
export type VisitNoteMetadata = { allergyOverrides?: AllergyOverride[]; nextVisit?: NextVisit };
export type VisitNoteView = import('@dental/api-client').VisitNote & {
  signedAt?: string | null;
  signedBy?: string | null;
  metadata?: VisitNoteMetadata | null;
};
