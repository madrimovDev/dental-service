import { Button, IconButton, StateView, StatusPill, Tabs, UndoToast } from '@dental/ui';
import { Drawer, Group, Select, UnstyledButton } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { ChevronRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { fullDayRangeToInstants } from '@/features/schedule/schedule.mappers';
import { formatDayMonth, formatWeekday } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  useAppointments,
  useBranchAvailability,
  useBranches,
  useDoctors,
  useMoveAppointment,
  useServices,
  useUpdateAppointmentStatus,
} from '../appointments.api';
import {
  addDaysToDateKey,
  appointmentErrorKey,
  CALENDAR_ZOOMS,
  type CalendarZoom,
  gridFromWorkHours,
  gridWithZoom,
  instantFromDayMinute,
  isOutsideWorkHours,
  localDateKey,
  localMinutes,
  minuteLabel,
  mondayOfWeek,
  newAppointmentHref,
  readStoredZoom,
  ZOOM_STORAGE_KEY,
} from '../appointments.mappers';
import type { Appointment, AppointmentStatus, CalendarEvent } from '../appointments.types';
import { AppointmentPanel } from './AppointmentPanel';
import { CalendarGrid } from './CalendarGrid';
import { CancelDialog } from './CancelDialog';
import { DayStatsCard } from './DayStatsCard';
import { FreeSlotsCard } from './FreeSlotsCard';
import { MoveDialog } from './MoveDialog';
import { StatusLegend } from './StatusLegend';
import { WaitlistCard } from './WaitlistCard';
import { WeekGrid } from './WeekGrid';

/**
 * A11 (CLI-438): "Bugun" Tashkent-kalendar kunga qarab aniqlanadi — brauzer
 * TZ'da emas (aks holda boshqa TZ'dagi brauzerda pill noto'g'ri kunda chiqadi).
 * `dateKey`/`todayKey` ikkalasi ham `localDateKey` (Tashkent) orqali olinadi.
 */
function isToday(dateKey: string): boolean {
  return dateKey === localDateKey(new Date().toISOString());
}

/** Qaytariladigan amal — `UndoToast` tugaguncha PATCH/POST YUBORILMAYDI (strike ham yozilmaydi). */
type PendingAction = {
  /** `${id}:${kind}` — UndoToast remount kaliti. */
  key: string;
  id: string;
  status: AppointmentStatus;
  label: string;
  commit: () => void;
};

export function CalendarScreen() {
  const { t, i18n } = useTranslation();
  const { hasPermission, activeBranchId } = useAuthStore();
  const [view, setView] = useState<'day' | 'week'>('day');
  const [branchId, setBranchId] = useState<string | null>(activeBranchId);
  const [date, setDate] = useState(() => new Date());
  const navigate = useNavigate();
  const open = () => navigate('/appointments/new');
  /** FT-05.1: bo'sh katak / bo'sh slot → yangi yozilish (doktor, filial, sana, vaqt oldindan). */
  const canCreate = hasPermission('appointment.create');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{
    kind: 'move' | 'cancel';
    appointment: Appointment;
  } | null>(null);
  /** FT-05.4: zoom 3 daraja (slot balandligi), `localStorage`da. */
  const [zoom, setZoom] = useState<CalendarZoom>(() =>
    readStoredZoom(typeof window === 'undefined' ? undefined : window.localStorage),
  );
  const changeZoom = (z: CalendarZoom) => {
    setZoom(z);
    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, z);
    } catch {
      // saqlash imkoni yo'q (private rejim) — daraja faqat shu sessiyada
    }
  };
  /** FT-05.4: planshet (<1024px) — o'ng panel drawer'ga, doktor ustunlari gorizontal scroll. */
  const isTablet = useMediaQuery('(max-width: 1023px)') ?? false;
  const [railOpen, setRailOpen] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const pendingRef = useRef<PendingAction | null>(null);
  /** Kutilayotgan (UndoToast) yoki yuborilgan, hali refetch bo'lmagan holatlar — optimistik ko'rinish. */
  const [overrides, setOverrides] = useState<Record<string, AppointmentStatus>>({});
  /** Sudrab ko'chirish: UndoToast tugaguncha ko'rinish yangi joyda, PATCH hali yuborilmagan. */
  const [moves, setMoves] = useState<
    Record<string, { startTime: string; endTime: string; doctorId: string }>
  >({});

  // A11 (CLI-438): pivot kun — `date` (brauzer-local Date, faqat navigatsiya/display
  // uchun) qaysi Tashkent kalendar kuniga tegishli ekanini aniqlaydi. Fetch range
  // shu kalitdan `fullDayRangeToInstants` (Tashkent +05:00 anchor, schedule.mappers)
  // orqali hisoblanadi — brauzer TZ `setHours(0,0,0,0)` ENDI ishlatilmaydi.
  const pivotKey = useMemo(() => localDateKey(date.toISOString()), [date]);

  const openNew = (p: { doctorId?: string | null; dateKey: string; startMinute: number }) =>
    navigate(newAppointmentHref({ ...p, branchId }));

  const { rangeStart, rangeEnd, dayKeys } = useMemo(() => {
    if (view === 'week') {
      const startKey = mondayOfWeek(pivotKey);
      const weekEndKey = addDaysToDateKey(startKey, 6);
      const keys = Array.from({ length: 7 }, (_, i) => addDaysToDateKey(startKey, i));
      const { startAt, endAt } = fullDayRangeToInstants(startKey, weekEndKey);
      return { rangeStart: new Date(startAt), rangeEnd: new Date(endAt), dayKeys: keys };
    }
    const { startAt, endAt } = fullDayRangeToInstants(pivotKey, pivotKey);
    return { rangeStart: new Date(startAt), rangeEnd: new Date(endAt), dayKeys: [pivotKey] };
  }, [view, pivotKey]);

  const {
    data: appts,
    isLoading: apptsLoading,
    isError: apptsError,
    refetch: refetchAppts,
  } = useAppointments({
    branchId: branchId ?? undefined,
    from: rangeStart.toISOString(),
    to: rangeEnd.toISOString(),
  });
  const { data: doctors } = useDoctors(branchId ?? undefined);
  const { data: servicesData } = useServices({ enabled: hasPermission('service.view') });
  const { data: branchesData } = useBranches();
  const statusMut = useUpdateAppointmentStatus();
  const moveMut = useMoveAppointment();
  const canViewSchedule = hasPermission('schedule.view');
  const { data: availability } = useBranchAvailability({
    branchId,
    date: pivotKey,
    enabled: canViewSchedule && view === 'day',
  });

  const branchOptions = useMemo(
    () => (branchesData ?? []).map((b) => ({ value: b.id, label: b.name })),
    [branchesData],
  );

  // SC-01: bemor ismi yozilish DTO'sidan (backend JOIN) — avval faqat birinchi 100 bemordan olinardi.
  const patientNameMap = useMemo(
    () => new Map((appts ?? []).map((a) => [a.patientId, a.patientName ?? ''])),
    [appts],
  );
  const patientName = (patientId: string) => patientNameMap.get(patientId) || '—';

  const doctorNameMap = useMemo(
    () => new Map((doctors ?? []).map((d) => [d.id, d.name])),
    [doctors],
  );
  const serviceNameMap = useMemo(
    () => new Map((servicesData ?? []).map((s) => [s.id, s.nameUz])),
    [servicesData],
  );

  // Sana sarlavhasi: "12-noyabr · payshanba" — uz'da lug'at (Intl `uz` ma'lumoti yo'q bo'lishi mumkin).
  const titleLabel = useMemo(
    () => `${formatDayMonth(date, i18n.language)} · ${formatWeekday(date, i18n.language)}`,
    [date, i18n.language],
  );

  // Rail kartalari `Appointment[]` kutadi (DS4-2 DayStatsCard/WaitlistCard) —
  // `useAppointments` allaqachon `Appointment[]` qaytaradi.
  const apptList = useMemo<Appointment[]>(
    () =>
      (appts ?? []).map((a) => {
        const status = overrides[a.id];
        const mv = moves[a.id];
        const base = mv ? { ...a, ...mv } : a;
        return status ? { ...base, status } : base;
      }),
    [appts, overrides, moves],
  );

  // Server holati override'ga yetib kelgach (refetch) override tushiriladi.
  useEffect(() => {
    setOverrides((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      const next = { ...prev };
      let changed = false;
      for (const a of appts ?? []) {
        if (next[a.id] === a.status) {
          delete next[a.id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [appts]);

  // Ko'chirish serverga yetib kelgach (refetch) vaqtinchalik joy tushiriladi.
  useEffect(() => {
    setMoves((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      const next = { ...prev };
      let changed = false;
      for (const a of appts ?? []) {
        const mv = next[a.id];
        if (
          mv &&
          new Date(a.startTime).getTime() === new Date(mv.startTime).getTime() &&
          new Date(a.endTime).getTime() === new Date(mv.endTime).getTime()
        ) {
          delete next[a.id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [appts]);

  // FT-05.2: grid oynasi filial ish vaqtidan (filial tanlanmagan — barcha filiallar birlashmasi);
  // oyna tashqarisidagi yozilishlar ham ko'rinadi va «soatdan tashqari» belgisi oladi.
  const workHoursByBranch = useMemo(
    () => new Map((branchesData ?? []).map((b) => [b.id, b.workHours ?? null])),
    [branchesData],
  );
  const grid = useMemo(
    () =>
      gridWithZoom(
        gridFromWorkHours(
          branchId != null
            ? [workHoursByBranch.get(branchId) ?? null]
            : [...workHoursByBranch.values()],
          apptList,
        ),
        zoom,
      ),
    [branchId, workHoursByBranch, apptList, zoom],
  );
  const outsideHoursIds = useMemo(
    () =>
      new Set(
        apptList
          .filter((a) => isOutsideWorkHours(a, workHoursByBranch.get(a.branchId)))
          .map((a) => a.id),
      ),
    [apptList, workHoursByBranch],
  );

  // Jadvalsiz ustun (P10): `schedule.view` bor va ma'lumot kelgan bo'lsagina bilinadi.
  const unscheduledDoctorIds = useMemo(() => {
    if (view !== 'day' || availability == null) return null;
    const scheduled = new Set(availability.doctors.map((d) => d.doctorId));
    return new Set((doctors ?? []).filter((d) => !scheduled.has(d.id)).map((d) => d.id));
  }, [view, availability, doctors]);

  // Sub-sarlavha hisoblari (client-side, appts/doctors/branch'dan).
  const apptCount = apptList.length;
  const activeDoctorCount = useMemo(
    () => new Set(apptList.map((a) => a.doctorId)).size,
    [apptList],
  );
  const branchLabel = useMemo(() => {
    if (branchId == null) return null;
    return branchOptions.find((b) => b.value === branchId)?.label ?? null;
  }, [branchId, branchOptions]);

  const shift = (delta: number) => {
    setDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + delta * (view === 'week' ? 7 : 1));
      return next;
    });
  };

  const openDetail = (event: CalendarEvent) => {
    setSelectedId(event.appointment.id);
    if (isTablet) setRailOpen(true);
  };
  const closeDetail = () => setSelectedId(null);
  const closeRail = () => {
    setRailOpen(false);
    setSelectedId(null);
  };

  const selected = selectedId == null ? null : (apptList.find((a) => a.id === selectedId) ?? null);

  /** Optimistik holatni olib tashlash (xato yoki qaytarish). */
  const clearOverride = useCallback((id: string) => {
    setMoves((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setOverrides((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  /** Kutilayotgan amalni darhol bajaradi (muddat tugadi / yangi amal boshlandi / ekrandan chiqildi). */
  const flushPending = useCallback(() => {
    const p = pendingRef.current;
    if (p == null) return;
    pendingRef.current = null;
    setPending(null);
    p.commit();
  }, []);

  // Sahifadan chiqilsa kutilayotgan amal yo'qolmaydi — bajariladi (UndoToast unmount'da commit qilmaydi).
  useEffect(() => () => flushPending(), [flushPending]);

  const startUndoable = (appt: Appointment, status: 'no_show', commit: () => void) => {
    flushPending(); // oldingi kutilayotgan amal bo'lsa — avval uni yakunla
    setOverrides((prev) => ({ ...prev, [appt.id]: status }));
    const action: PendingAction = {
      key: `${appt.id}:${status}`,
      id: appt.id,
      status,
      label: t('calendar.marked_no_show', {
        name: patientName(appt.patientId),
      }),
      commit,
    };
    pendingRef.current = action;
    setPending(action);
  };

  const markNoShow = (appt: Appointment) =>
    startUndoable(appt, 'no_show', () =>
      statusMut.mutate(
        { id: appt.id, status: 'no_show' },
        { onError: () => clearOverride(appt.id) },
      ),
    );

  const moveErrorMessage = (err: unknown): string => {
    const key = appointmentErrorKey(err);
    return t(key === 'common.error' ? 'appointments.move_failed' : key);
  };

  /**
   * Sudrab (yoki panel orqali) ko'chirish: joy darhol yangilanadi, `UndoToast` tugagach
   * PATCH ketadi. Server 409 qaytarsa yozilish joyiga qaytadi va xabar chiqadi.
   */
  const moveAppointment = (
    appt: Appointment,
    doctorId: string,
    startMinute: number,
    dateKey: string = pivotKey,
  ) => {
    const durationMs = new Date(appt.endTime).getTime() - new Date(appt.startTime).getTime();
    const startTime = instantFromDayMinute(dateKey, startMinute);
    const endTime = new Date(new Date(startTime).getTime() + durationMs).toISOString();
    const sameSpot =
      doctorId === appt.doctorId &&
      localMinutes(appt.startTime) === startMinute &&
      localDateKey(appt.startTime) === dateKey;
    if (sameSpot) return;
    flushPending();
    setMoves((prev) => ({ ...prev, [appt.id]: { startTime, endTime, doctorId } }));
    const hh = minuteLabel(startMinute);
    // Boshqa kunga (hafta ko'rinishi) ko'chirilsa — kun ham ko'rsatiladi.
    const timeLabel =
      dateKey === localDateKey(appt.startTime)
        ? hh
        : `${dateKey.slice(8, 10)}.${dateKey.slice(5, 7)} ${hh}`;
    const action: PendingAction = {
      key: `${appt.id}:move:${startTime}:${doctorId}`,
      id: appt.id,
      status: appt.status,
      label: t('appointments.moved', {
        name: patientName(appt.patientId),
        doctor: doctorNameMap.get(doctorId) ?? '',
        time: timeLabel,
      }),
      commit: () =>
        moveMut.mutate(
          {
            id: appt.id,
            startTime,
            endTime,
            ...(doctorId !== appt.doctorId ? { doctorId } : {}),
          },
          {
            onError: (err) => {
              clearOverride(appt.id);
              notifications.show({ color: 'red', message: moveErrorMessage(err) });
            },
          },
        ),
    };
    pendingRef.current = action;
    setPending(action);
  };

  /**
   * FT-05.3: pastki chetdan cho'zib davomiylikni o'zgartirish — boshlanish o'zgarmaydi,
   * tugash yangi daqiqaga (15 daqiqa qadam). Ko'chirish bilan bir xil UndoToast + 409 yo'li.
   */
  const resizeAppointment = (appt: Appointment, endMinute: number) => {
    const endTime = instantFromDayMinute(localDateKey(appt.startTime), endMinute);
    if (new Date(endTime).getTime() === new Date(appt.endTime).getTime()) return;
    flushPending();
    setMoves((prev) => ({
      ...prev,
      [appt.id]: { startTime: appt.startTime, endTime, doctorId: appt.doctorId },
    }));
    const action: PendingAction = {
      key: `${appt.id}:resize:${endTime}`,
      id: appt.id,
      status: appt.status,
      label: t('appointments.resized', {
        name: patientName(appt.patientId),
        time: minuteLabel(endMinute),
      }),
      commit: () =>
        moveMut.mutate(
          { id: appt.id, startTime: appt.startTime, endTime },
          {
            onError: (err) => {
              clearOverride(appt.id);
              notifications.show({ color: 'red', message: moveErrorMessage(err) });
            },
          },
        ),
    };
    pendingRef.current = action;
    setPending(action);
  };

  const undoPending = () => {
    const p = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    // Hech narsa yuborilmagan — faqat optimistik ko'rinish qaytariladi.
    if (p) clearOverride(p.id);
  };

  const changeStatus = (appt: Appointment, to: AppointmentStatus) =>
    statusMut.mutate({ id: appt.id, status: to });

  const rail = (
    <div data-testid="calendar-rail" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {selected != null && dialog == null && (
        <AppointmentPanel
          appointment={selected}
          patientName={patientName(selected.patientId)}
          doctorName={doctorNameMap.get(selected.doctorId) ?? '—'}
          serviceNames={(selected.serviceIds ?? []).flatMap((id) => serviceNameMap.get(id) ?? [])}
          canEdit={hasPermission('appointment.edit')}
          canCancel={hasPermission('appointment.cancel')}
          canOpenPatient={hasPermission('patient.view')}
          onStatus={(to) => changeStatus(selected, to)}
          onNoShow={() => markNoShow(selected)}
          onCancel={() => {
            flushPending();
            setDialog({ kind: 'cancel', appointment: selected });
          }}
          onClose={closeDetail}
          onMove={() => {
            flushPending();
            setDialog({ kind: 'move', appointment: selected });
          }}
        />
      )}
      <DayStatsCard
        appts={apptList}
        isToday={isToday(pivotKey)}
        dayLabel={formatDayMonth(date, i18n.language)}
      />
      {/* DS12: jonli "Bo'sh slot" kartasi — faqat `schedule.view` ruxsati
          bo'lganda render (cheklangan rollarda 403 oldini olish, CLI-153). */}
      {hasPermission('schedule.view') && (
        <FreeSlotsCard
          branchId={branchId}
          date={pivotKey}
          enabled
          onPick={
            canCreate
              ? ({ doctorId, startMinute }) => openNew({ doctorId, dateKey: pivotKey, startMinute })
              : undefined
          }
        />
      )}
      <WaitlistCard appts={apptList} />
    </div>
  );

  return (
    <div>
      <Group justify="flex-end" gap="xs" mb="md">
        {canCreate && (
          <Button variant="primary" onClick={open}>
            {t('appointments.create')}
          </Button>
        )}
      </Group>

      {/* Header row: chevron-nav + sana sarlavha + Bugun pill + Day/Week toggle + branch filter */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          marginTop: 'var(--space-4)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <IconButton bordered label={t('common.back')} onClick={() => shift(-1)}>
            <ChevronRight style={{ transform: 'rotate(180deg)' }} />
          </IconButton>
          <IconButton bordered label={t('common.next')} onClick={() => shift(1)}>
            <ChevronRight />
          </IconButton>
          <Button variant="default" onClick={() => setDate(new Date())}>
            {t('appointments.today')}
          </Button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                fontSize: 17,
                fontWeight: 700,
                color: 'var(--ink)',
                fontFamily: 'var(--font-sans)',
              }}
            >
              {titleLabel}
            </span>
            {isToday(pivotKey) && (
              // Statik joriy-kun markeri — LOCKED StatusPill `accent` variant
              // (--primary-soft fon, kontrast-validatsiyalangan matn light+dark, DS0/CLI-80).
              <StatusPill status="accent" dot={false}>
                {t('appointments.today')}
              </StatusPill>
            )}
          </div>
          <span style={{ fontSize: 12, color: 'var(--ink-3)', fontFamily: 'var(--font-sans)' }}>
            {t('appointments.summary_appts', { count: apptCount })} ·{' '}
            {t('appointments.summary_doctors', { count: activeDoctorCount })}
            {branchLabel != null ? ` · ${branchLabel}` : ''}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginLeft: 'auto',
            flexWrap: 'wrap',
          }}
        >
          {/* biome-ignore lint/a11y/useSemanticElements: fieldset brauzer chegarasini qo'shadi — toolbar guruhi */}
          <div
            role="group"
            aria-label={t('calendar.zoom')}
            style={{
              display: 'flex',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden',
            }}
          >
            {CALENDAR_ZOOMS.map((z) => (
              <UnstyledButton
                key={z}
                aria-pressed={zoom === z}
                onClick={() => changeZoom(z)}
                style={{
                  minHeight: 44,
                  minWidth: 44,
                  padding: '0 12px',
                  fontSize: 'var(--text-xs)',
                  fontWeight: zoom === z ? 700 : 500,
                  background: zoom === z ? 'var(--primary-soft)' : 'var(--surface)',
                  color: zoom === z ? 'var(--ink)' : 'var(--ink-2)',
                }}
              >
                {t(`calendar.zoom_${z}`)}
              </UnstyledButton>
            ))}
          </div>
          {isTablet && (
            <Button variant="default" onClick={() => setRailOpen(true)}>
              {t('calendar.rail_open')}
            </Button>
          )}
          <Tabs
            value={view}
            onChange={(v) => setView(v as 'day' | 'week')}
            variant="pill"
            items={[
              { id: 'day', label: t('appointments.view_day') },
              { id: 'week', label: t('appointments.view_week') },
            ]}
          />
          <Select
            placeholder={t('appointments.filter_branch')}
            aria-label={t('appointments.filter_branch')}
            clearable
            data={branchOptions}
            value={branchId}
            onChange={setBranchId}
          />
        </div>
      </div>

      {/* Status legend strip */}
      <div style={{ marginTop: 14 }}>
        <StatusLegend />
      </div>

      {/* Body: kalendar (left) + 296px rail (right) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isTablet ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) 296px',
          gap: 16,
          marginTop: 16,
        }}
      >
        <div style={{ minWidth: 0 }}>
          {apptsLoading ? (
            <StateView status="loading" skeleton="cards" />
          ) : apptsError ? (
            <StateView
              status="error"
              title={t('states.error_title')}
              retryLabel={t('states.retry')}
              onRetry={() => refetchAppts()}
            />
          ) : view === 'day' ? (
            <CalendarGrid
              appointments={apptList}
              doctors={doctors ?? []}
              patientName={patientName}
              onSlotClick={openDetail}
              selectedId={selectedId}
              unscheduledDoctorIds={unscheduledDoctorIds}
              grid={grid}
              outsideHoursIds={outsideHoursIds}
              canMove={hasPermission('appointment.edit')}
              onMove={(appt, doctorId, startMinute) => moveAppointment(appt, doctorId, startMinute)}
              onResize={resizeAppointment}
              onCellClick={
                canCreate
                  ? ({ doctorId, startMinute }) =>
                      openNew({ doctorId, dateKey: pivotKey, startMinute })
                  : undefined
              }
            />
          ) : (
            <WeekGrid
              appointments={apptList}
              dayKeys={dayKeys}
              grid={grid}
              outsideHoursIds={outsideHoursIds}
              patientName={patientName}
              onSlotClick={openDetail}
              selectedId={selectedId}
              canMove={hasPermission('appointment.edit')}
              onMove={(appt, dateKey, startMinute) =>
                moveAppointment(appt, appt.doctorId, startMinute, dateKey)
              }
              onResize={resizeAppointment}
              onCellClick={
                canCreate
                  ? ({ dateKey, startMinute }) => openNew({ dateKey, startMinute })
                  : undefined
              }
            />
          )}
        </div>

        {isTablet ? null : rail}
      </div>

      {isTablet && (
        <Drawer
          opened={railOpen}
          onClose={closeRail}
          position="right"
          size={340}
          title={t('calendar.panel_title')}
        >
          {rail}
        </Drawer>
      )}

      {dialog?.kind === 'move' && (
        <MoveDialog
          appointment={dialog.appointment}
          patientName={patientName(dialog.appointment.patientId)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === 'cancel' && (
        <CancelDialog
          appointment={dialog.appointment}
          patientName={patientName(dialog.appointment.patientId)}
          onClose={() => setDialog(null)}
          onRebook={() =>
            navigate(
              `/appointments/new?patientId=${dialog.appointment.patientId}&doctorId=${dialog.appointment.doctorId}&branchId=${dialog.appointment.branchId}`,
            )
          }
        />
      )}

      {pending != null && (
        <UndoToast
          key={pending.key}
          floating
          undoLabel={t('calendar.undo')}
          secondsSuffix={t('calendar.seconds')}
          onUndo={undoPending}
          onCommit={flushPending}
        >
          {pending.label}
        </UndoToast>
      )}
    </div>
  );
}
