import type {
  Appointment,
  Patient,
  PatientDetailDto,
  PatientListItem as PatientListItemDto,
} from '@dental/api-client';
import { formatDayMonth } from '@/lib/format';
import type { PatientDetail, PatientListItem } from './patients.types';

type TFn = (key: string) => string;

export function calcAge(dob: string | null, now = new Date()): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age -= 1;
  return age;
}

export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getUTCFullYear()}`;
}

export function formatVisitDay(iso: string, lang: string, t: TFn, now = new Date()): string {
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return t('patientsList.today');
  const day = formatDayMonth(d, lang, { month: 'short' });
  return d.getFullYear() === now.getFullYear() ? day : `${day} ${d.getFullYear()}`;
}

export function formatVisitTime(iso: string, lang: string, t: TFn): string {
  const time = new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${formatVisitDay(iso, lang, t)}, ${time}`;
}

export function pickNextAppointment(items: Appointment[], now = Date.now()): Appointment | null {
  return (
    items
      .filter(
        (a) =>
          new Date(a.startTime).getTime() >= now &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show' &&
          a.status !== 'completed',
      )
      .sort((a, b) => a.startTime.localeCompare(b.startTime))[0] ?? null
  );
}

function genderLabel(g: Patient['gender'], t: TFn): string {
  return g ? t(`patients.gender.${g}`) : '';
}

export function toPatientListItem(p: PatientListItemDto, t: TFn): PatientListItem {
  return {
    id: p.id,
    fullName: p.fullName,
    phone: p.phone,
    age: calcAge(p.dateOfBirth),
    genderLabel: genderLabel(p.gender, t),
    tags: p.tags ?? [],
    balance: p.balance,
    nextAppointmentAt: p.nextAppointmentAt,
    lastVisitAt: p.lastVisitAt,
    recall: p.recall,
    allergies: p.allergies,
    noShowStrikes: p.noShowStrikes,
    flagged: p.flagged,
    flags: p.flags,
  };
}

export function toPatientDetail(p: PatientDetailDto, t: TFn): PatientDetail {
  return {
    id: p.id,
    fullName: p.fullName,
    phone: p.phone,
    phoneSecondary: p.phoneSecondary,
    dateOfBirthFormatted: formatDate(p.dateOfBirth),
    age: calcAge(p.dateOfBirth),
    genderLabel: genderLabel(p.gender, t),
    passport: p.passport,
    address: p.address,
    notes: p.notes,
    tags: p.tags ?? [],
    source: p.source,
    insurance: p.insurance,
    insuranceStatus: p.insuranceStatus,
    defaultDiscountPercent:
      p.defaultDiscountPercent != null ? Number(p.defaultDiscountPercent) : null,
    archived: p.archivedAt != null,
    allergies: p.allergies,
    telegramLinked: p.telegramLinked,
    photoUrl: p.photoUrl ?? null,
  };
}
