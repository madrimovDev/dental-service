import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAvailability } from '@/features/schedule/schedule.api';
import { localDateParam, slotTimeLabel } from '@/features/schedule/schedule.mappers';
import type { UnavailableSlot } from '../appointments.types';
import styles from './SlotPicker.module.css';

const NOON_MINUTE = 12 * 60;

function localMinute(iso: string): number {
  const [h, m] = slotTimeLabel(iso).split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

type SlotCell = { start: string; end: string; reason: UnavailableSlot['reason'] | null };

export function SlotPicker({
  doctorId,
  branchId,
  dateKey,
  slotMinutes,
  value,
  preferredTime: initialTime,
  excludeAppointmentId,
  onChange,
}: {
  doctorId: string;
  branchId: string;
  dateKey: string;
  slotMinutes: number;
  value: string | null;
  preferredTime?: string;
  excludeAppointmentId?: string;
  onChange: (start: string, end: string) => void;
}) {
  const { t } = useTranslation();
  const { data: availability, isLoading } = useAvailability({
    doctorId: doctorId || null,
    branchId: branchId || null,
    date: dateKey,
    slotMinutes,
    excludeAppointmentId,
  });
  const freeSlots = availability?.slots ?? [];
  const unavailable =
    (availability as { unavailable?: UnavailableSlot[] } | undefined)?.unavailable ?? [];

  const basis = `${doctorId}|${branchId}|${dateKey}|${slotMinutes}`;
  const prevBasis = useRef(basis);
  // biome-ignore lint/correctness/useExhaustiveDependencies: faqat baza string o'zgarsa ishlaydi
  useEffect(() => {
    if (prevBasis.current !== basis) {
      prevBasis.current = basis;
      onChange('', '');
    }
  }, [basis]);

  const [preferredTime, setPreferredTime] = useState<string | null>(
    initialTime && /^\d{2}:\d{2}$/.test(initialTime) ? initialTime : null,
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: `onChange` har renderda yangi; faqat quyidagi qiymatlar kerak
  useEffect(() => {
    if (preferredTime == null || value != null) return;
    const match = freeSlots.find(
      (s) =>
        slotTimeLabel(s.start) === preferredTime && localDateParam(new Date(s.start)) === dateKey,
    );
    if (match) onChange(match.start, match.end);
  }, [freeSlots, preferredTime, value, dateKey]);

  const cells: SlotCell[] = useMemo(() => {
    const all: SlotCell[] = [
      ...freeSlots.map((s) => ({ start: s.start, end: s.end, reason: null })),
      ...unavailable.map((u) => ({ start: u.start, end: u.end, reason: u.reason })),
    ];
    return all.sort((a, b) => a.start.localeCompare(b.start));
  }, [freeSlots, unavailable]);
  const morning = cells.filter((c) => localMinute(c.start) < NOON_MINUTE);
  const afternoon = cells.filter((c) => localMinute(c.start) >= NOON_MINUTE);

  const slotButton = (c: SlotCell) =>
    c.reason == null ? (
      <button
        key={c.start}
        type="button"
        className={styles.slot}
        aria-pressed={value === c.start}
        onClick={() => {
          setPreferredTime(null);
          onChange(c.start, c.end);
        }}
      >
        {slotTimeLabel(c.start)}
      </button>
    ) : (
      <button key={c.start} type="button" className={styles.slotOff} aria-disabled="true">
        {slotTimeLabel(c.start)}
        <span className={styles.why}>
          {t(`booking.reason_${c.reason}`, { minutes: slotMinutes })}
        </span>
      </button>
    );

  if (slotMinutes <= 0 || !doctorId) {
    return (
      <span className={styles.subtitle}>
        {t(slotMinutes <= 0 ? 'appointments.pick_service_first' : 'booking.pick_doctor_first')}
      </span>
    );
  }
  if (isLoading) return <span className={styles.subtitle}>{t('common.loading')}</span>;
  if (cells.length === 0) {
    return (
      <span className={styles.subtitle}>
        {availability?.workHoursConfigured === false
          ? t('appointments.work_hours_not_configured')
          : t('appointments.no_slots')}
      </span>
    );
  }
  return (
    <>
      {freeSlots.length === 0 && (
        <span className={styles.subtitle}>{t('appointments.no_slots')}</span>
      )}
      {morning.length > 0 && (
        <div className={styles.group}>
          <span className={styles.groupLabel}>{t('booking.morning')}</span>
          <div className={styles.chips}>{morning.map(slotButton)}</div>
        </div>
      )}
      {afternoon.length > 0 && (
        <div className={styles.group}>
          <span className={styles.groupLabel}>{t('booking.afternoon')}</span>
          <div className={styles.chips}>{afternoon.map(slotButton)}</div>
        </div>
      )}
    </>
  );
}
