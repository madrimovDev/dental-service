import type {
  getMedicalRecord,
  Patient,
  PatientDetailDto,
  PatientListItem as PatientListItemDto,
} from '@dental/api-client';

type MedicalRecord = Awaited<ReturnType<typeof getMedicalRecord>>['data'];

export type ListParams = {
  search?: string;
  archived?: boolean;
  /** FU-24: «Qarzdorlar» filtri (balans > 0). */
  debt?: boolean;
  recall?: boolean;
  page: number;
  pageSize?: number;
};

export type PatientListItem = {
  id: string;
  fullName: string;
  phone: string | null;
  age: number | null;
  genderLabel: string;
  tags: string[];
  balance: number | null;
  // FU-24: eng yaqin kelajak faol yozilish (ISO) — `appointment.view`siz null.
  nextAppointmentAt: string | null;
  lastVisitAt: string | null;
  recall: PatientListItemDto['recall'];
  allergies: PatientListItemDto['allergies'];
  // CLI-474 (L7): faol no-show strike soni + chegara belgisi.
  noShowStrikes: number;
  flagged: boolean;
  // UI-R6: ro'yxat belgilari.
  flags: PatientFlags;
};

/** UI-R6: ro'yxat belgilari (backend `flags`). allergy — faqat bor/yo'q. */
export type PatientFlags = {
  allergy: boolean;
  debt: boolean;
  noShows: number;
  telegram: boolean;
};

/** UI-R6: telefon dublikat tekshiruvi natijasi (faqat id + ism). */
export type PhoneCheckMatch = { id: string; fullName: string };

export type PatientDetail = {
  id: string;
  fullName: string;
  phone: string | null;
  phoneSecondary: string | null;
  dateOfBirthFormatted: string | null;
  age: number | null;
  genderLabel: string;
  passport: string | null;
  address: string | null;
  notes: string | null;
  tags: string[];
  source: string | null;
  insurance: Patient['insurance'];
  insuranceStatus: Patient['insuranceStatus'];
  /** FT-04.3: doimiy chegirma foizi (son); yo'q — null. */
  defaultDiscountPercent?: number | null;
  archived: boolean;
  allergies: PatientDetailDto['allergies'];
  telegramLinked: boolean;
  /** FT-06.2: avatar (`/uploads/...` serve URL; `useAuthedObjectUrl` bilan olinadi). */
  photoUrl?: string | null;
};

/**
 * Tibbiy karta + anamnez tasdig'i (UI-D2). `confirmedAt`/`confirmedBy` backend'da bor;
 * generated model kontrakt regeneratsiyasigacha ularni bilmaydi — shu paytgacha kengaytma.
 */
export type MedicalRecordView = MedicalRecord & {
  confirmedAt?: string | null;
  confirmedBy?: string | null;
  /** FX-28: bot anketasi (qoralama) — kontrakt regeneratsiyasigacha kengaytma. */
  questionnaireAnswers?: Record<string, string> | null;
  questionnaireAt?: string | null;
};

export type { Patient };
