import type {
  MedicalRecord,
  Patient,
  PatientEmergencyContact,
  PatientRelative,
} from '@dental/db-schema';
import { maskString } from './patients.mask.ts';
import type {
  EmergencyContactDto,
  MedicalRecordDto,
  MedicalRecordHistoryEntryDto,
  PatientDetailDto,
  PatientDto,
  PatientListItemDto,
  PatientRelativeDto,
  PatientVisitDto,
} from './patients.schema.ts';

/** Medical record snapshot'larida o'zgargan field'lar (audit_log before/after). */
const MEDICAL_RECORD_TRACKED_FIELDS = [
  'anamnez',
  'chronicConditions',
  'currentMedications',
  'allergies',
  'bloodType',
  'pregnancyStatus',
  'testResults',
  'questionnaireAnswers',
] as const;

type AuditHistoryRow = {
  id: string;
  changedAt: Date;
  changedById: string | null;
  changedByName: string | null;
  before: unknown;
  after: unknown;
};

/** audit_log yozuvi → tarix DTO (field-darajali diff). */
export const toMedicalRecordHistoryEntry = (row: AuditHistoryRow): MedicalRecordHistoryEntryDto => {
  const before = (row.before ?? {}) as Record<string, unknown>;
  const after = (row.after ?? {}) as Record<string, unknown>;
  const changes = MEDICAL_RECORD_TRACKED_FIELDS.filter(
    (f) => JSON.stringify(before[f] ?? null) !== JSON.stringify(after[f] ?? null),
  ).map((f) => ({ field: f, before: before[f] ?? null, after: after[f] ?? null }));

  return {
    id: row.id,
    changedAt: row.changedAt.toISOString(),
    changedBy: row.changedById ? { id: row.changedById, fullName: row.changedByName ?? '' } : null,
    changes,
  };
};

/**
 * Patient DB row → wire DTO.
 * ⚠️ `dateOfBirth` is a drizzle `date` column (string mode) — passthrough, NO .toISOString().
 * `archivedAt`/`createdAt`/`updatedAt` are `timestamp` (Date) → ISO string.
 */
/** Sug'urta holati (V3-5) — none/inactive/expired/active. */
const computeInsuranceStatus = (
  ins: Patient['insurance'],
): 'active' | 'expired' | 'inactive' | 'none' => {
  if (!ins) return 'none';
  if (ins.isActive === false) return 'inactive';
  if (ins.expiryDate && ins.expiryDate < new Date().toISOString().slice(0, 10)) return 'expired';
  return 'active';
};

export const toPatientDto = (row: Patient): PatientDto => ({
  id: row.id,
  tenantId: row.tenantId,
  fullName: row.fullName,
  dateOfBirth: row.dateOfBirth ?? null,
  gender: row.gender ?? null,
  phone: row.phone ?? null,
  phoneSecondary: row.phoneSecondary ?? null,
  passport: row.passport ?? null,
  address: row.address ?? null,
  photoUrl: row.photoUrl ?? null,
  notes: row.notes ?? null,
  tags: row.tags ?? [],
  source: row.source ?? null,
  insurance: row.insurance
    ? {
        provider: row.insurance.provider,
        policyNumber: row.insurance.policyNumber,
        coverageType: row.insurance.coverageType ?? null,
        expiryDate: row.insurance.expiryDate ?? null,
        isActive: row.insurance.isActive ?? null,
      }
    : null,
  insuranceStatus: computeInsuranceStatus(row.insurance),
  allowEmergencyRecall: row.allowEmergencyRecall,
  defaultDiscountPercent: row.defaultDiscountPercent ?? null,
  archivedAt: row.archivedAt ? row.archivedAt.toISOString() : null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

export const toPatientDetailDto = (
  row: Patient & { allergies: PatientDetailDto['allergies'] },
): PatientDetailDto => ({
  ...toPatientDto(row),
  allergies: row.allergies,
  telegramLinked: Boolean(row.telegramChatId),
});

/**
 * List item — Patient DTO + computed balance + no-show flag (PII masked upstream)
 * + UI-R6 belgilar (`flags`): allergiya, qarz,
 * faol no-show soni, Telegram ulangan-ulanmagan. `telegramChatId` o'zi hech qachon
 * DTO'ga chiqmaydi — faqat boolean.
 */
export const toPatientListItemDto = (
  row: Patient & {
    balance: number | null;
    nextAppointmentAt: Date | null;
    lastVisitAt: Date | null;
    recall: PatientListItemDto['recall'];
    noShowStrikes: number;
    flagged: boolean;
    allergies: PatientDetailDto['allergies'];
  },
): PatientListItemDto => ({
  ...toPatientDto(row),
  allergies: row.allergies,
  balance: row.balance,
  nextAppointmentAt: row.nextAppointmentAt ? row.nextAppointmentAt.toISOString() : null,
  lastVisitAt: row.lastVisitAt ? row.lastVisitAt.toISOString() : null,
  recall: row.recall,
  noShowStrikes: row.noShowStrikes,
  flagged: row.flagged,
  flags: {
    allergy: row.allergies.length > 0,
    debt: (row.balance ?? 0) > 0,
    noShows: row.noShowStrikes,
    telegram: Boolean(row.telegramChatId),
  },
});

export const toPatientVisitDto = (
  row: Omit<PatientVisitDto, 'date'> & { date: Date },
): PatientVisitDto => ({
  id: row.id,
  date: row.date.toISOString(),
  doctorName: row.doctorName,
  status: row.status,
});

/** Medical record DB row → wire DTO. Timestamps ISO; JSONB fields passthrough. */
export const toMedicalRecordDto = (row: MedicalRecord): MedicalRecordDto => ({
  id: row.id,
  tenantId: row.tenantId,
  patientId: row.patientId,
  anamnez: row.anamnez ?? null,
  chronicConditions: row.chronicConditions ?? null,
  currentMedications: row.currentMedications ?? null,
  allergies: row.allergies ?? null,
  bloodType: row.bloodType ?? null,
  pregnancyStatus: row.pregnancyStatus ?? null,
  testResults: row.testResults ?? null,
  confirmedAt: row.confirmedAt?.toISOString() ?? null,
  confirmedBy: row.confirmedBy ?? null,
  questionnaireAnswers: row.questionnaireAnswers ?? null,
  questionnaireAt: row.questionnaireAt?.toISOString() ?? null,
  lastUpdatedBy: row.lastUpdatedBy ?? null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
});

/** Qarindosh link row DTO (`relatives.add` raw insert qaytaradi). */
export const toPatientRelativeDto = (row: PatientRelative): PatientRelativeDto => ({
  id: row.id,
  tenantId: row.tenantId,
  patientId: row.patientId,
  relativePatientId: row.relativePatientId,
  relationship: row.relationship,
  createdAt: row.createdAt.toISOString(),
});

/**
 * Erkin emergency contact row → wire DTO.
 * PT-02: `canViewPii=false` bo'lsa telefon maskalanadi (bemor telefoni bilan bir xil qoida:
 * oxirgi 4 raqam ochiq). Default `true` — chaqiruvchi ruxsatni aniq beradi/olib tashlaydi.
 */
export const toEmergencyContactDto = (
  row: PatientEmergencyContact,
  opts: { canViewPii: boolean } = { canViewPii: true },
): EmergencyContactDto => ({
  id: row.id,
  tenantId: row.tenantId,
  patientId: row.patientId,
  name: row.name,
  phone: opts.canViewPii ? row.phone : maskString(row.phone, 4),
  relationship: row.relationship ?? null,
  isPrimary: row.isPrimary,
  createdAt: row.createdAt.toISOString(),
});
