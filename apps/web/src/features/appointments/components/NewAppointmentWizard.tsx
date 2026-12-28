import { Button, ModalSheet } from '@dental/ui';
import { Alert, Select } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { AlertTriangle } from 'lucide-react';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useWorkspaceBranches } from '@/features/auth';
import { usePatientRaw, usePatients } from '@/features/patients';
import { localDateParam, slotTimeLabel } from '@/features/schedule/schedule.mappers';
import { formatCurrency, formatDayMonth } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  useBookingContext,
  useBranches,
  useCreateAppointment,
  useDoctors,
  useServicePrices,
  useServices,
} from '../appointments.api';
import { appointmentErrorKey } from '../appointments.mappers';
import { type WizardValues, wizardSchema } from '../appointments.schema';
import styles from './NewAppointmentWizard.module.css';
import { SlotPicker } from './SlotPicker';

type Option = { value: string; label: string };

const TZ = 'Asia/Tashkent';
/** `?date=YYYY-MM-DD` → klinika-local kun (tush vaqti — `localDateParam` TZ chetiga chiqmaydi). */
function parseDateKey(key: string | undefined): Date | null {
  if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const d = new Date(`${key}T12:00:00+05:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * UI-R3: bitta ekranli yozilish — 1 Bemor · 2 Xizmat · 3 Shifokor · 4 Vaqt + yopishqoq
 * xulosa. Yo'q slot yonida sabab (SC-07), lab muddati ogohlantirishi, reja bosqichi
 * taklifi va Telegram eslatma matni oldindan ko'rinadi.
 */
export function NewAppointmentWizard({
  onClose,
  initialPatientId,
  initialDoctorId,
  initialBranchId,
  initialDate,
  initialTime,
}: {
  onClose: () => void;
  /** FX-110: «Yozish» tugmalari uzatgan bemor (`?patientId=`) — oldindan tanlanadi. */
  initialPatientId?: string;
  /** FT-05.1: kalendar katagidan — shifokor, filial, sana (YYYY-MM-DD), vaqt (HH:MM). */
  initialDoctorId?: string;
  initialBranchId?: string;
  initialDate?: string;
  initialTime?: string;
}) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { activeBranchId, hasPermission } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  // CLI-454: bemor qidiruvi serverga debounced uzatiladi (100 ta chegarasiz ro'yxat emas).
  const [patientSearch, setPatientSearch] = useState('');
  const [debouncedPatientSearch] = useDebouncedValue(patientSearch, 300);
  const { data: patientsData } = usePatients({
    search: debouncedPatientSearch,
    page: 1,
    pageSize: 100,
  });
  const { data: servicesData } = useServices({ enabled: hasPermission('service.view') });
  const { data: branchesData } = useBranches();
  const createMut = useCreateAppointment();

  // Tenant-wide foydalanuvchi (activeBranchId=null yoki allowAllBranches — FX-29) filialni
  // shu ekranda tanlaydi (CLI-151). Variantlar — RBAC-safe workspace-branches'dan.
  const { data: workspaceBranches } = useWorkspaceBranches();
  const needsBranchSelect = activeBranchId == null || workspaceBranches?.allowAllBranches === true;
  const branchOptions: Option[] = (
    workspaceBranches?.allowAllBranches ? workspaceBranches.branches : (branchesData ?? [])
  ).map((b) => ({ value: b.id, label: b.name }));

  // FX-110: oldindan tanlangan bemor qidiruv natijasida bo'lmasligi mumkin — detail alohida yuklanadi.
  const { data: initialPatient } = usePatientRaw(initialPatientId ?? '');

  const patients: Option[] = (patientsData?.items ?? []).map((p) => ({
    value: p.id,
    label: p.fullName,
  }));
  if (initialPatient && !patients.some((p) => p.value === initialPatient.id)) {
    patients.unshift({ value: initialPatient.id, label: initialPatient.fullName });
  }

  const form = useForm<WizardValues>({
    initialValues: {
      branchId: initialBranchId ?? activeBranchId ?? '',
      patientId: initialPatientId ?? '',
      doctorId: initialDoctorId ?? '',
      serviceIds: [],
      date: parseDateKey(initialDate) ?? new Date(),
      startTime: null,
      endTime: null,
      notes: '',
    },
    validate: zod4Resolver(wizardSchema),
  });

  // FX-34: tanlangan filialga biriktirilgan shifokorlar.
  const { data: doctors } = useDoctors(form.values.branchId || undefined);
  const doctorOptions: Option[] = (doctors ?? []).map((d) => ({ value: d.id, label: d.name }));

  // slotMinutes = Σ tanlangan xizmatlar davomiyligi (xizmat yo'q → 0 → availability o'chiq).
  const durationByService = useMemo(
    () => new Map((servicesData ?? []).map((s) => [s.id, s.durationMinutes])),
    [servicesData],
  );
  const slotMinutes = form.values.serviceIds.reduce(
    (sum, id) => sum + (durationByService.get(id) ?? 0),
    0,
  );

  // Narx chip'lari (filial narxi): faqat faol xizmatlar uchun; filial tanlanmaguncha ko'rsatilmaydi.
  const priceBranchId = form.values.branchId || null;
  const priceByService = useServicePrices(
    (servicesData ?? []).map((s) => s.id),
    priceBranchId,
    hasPermission('service.view'),
  );
  const totalPrice = form.values.serviceIds.reduce(
    (sum, id) => sum + (priceByService.get(id) ?? 0),
    0,
  );
  const hasUnpriced = form.values.serviceIds.some(
    (id) => priceByService.has(id) && priceByService.get(id) === null,
  );

  const dateParam = localDateParam(form.values.date);

  const { data: bookingCtx } = useBookingContext(form.values.patientId || null);
  const plan = bookingCtx?.nextPlanStage ?? null;

  const submit = () => {
    setError(null);
    // A10: majburiy maydonlar submit'dan oldin tekshiriladi (inline xato).
    const result = form.validate();
    if (result.hasErrors) return;
    if (!form.values.startTime || !form.values.endTime) return;
    createMut.mutate(
      {
        branchId: form.values.branchId,
        patientId: form.values.patientId,
        doctorId: form.values.doctorId,
        serviceIds: form.values.serviceIds,
        startTime: form.values.startTime,
        endTime: form.values.endTime,
        notes: form.values.notes,
      },
      {
        onSuccess: () => setDone(true),
        onError: (err) => setError(t(appointmentErrorKey(err))),
      },
    );
  };

  const toggleService = (id: string) => {
    const cur = form.values.serviceIds;
    form.setFieldValue('serviceIds', cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };

  const applyPlan = () => {
    if (!plan) return;
    if (plan.serviceId) form.setFieldValue('serviceIds', [plan.serviceId]);
    form.setFieldValue('doctorId', plan.doctorId);
  };

  const selectedPatient =
    patientsData?.items.find((p) => p.id === form.values.patientId) ??
    (initialPatient && initialPatient.id === form.values.patientId
      ? {
          fullName: initialPatient.fullName,
          phone: initialPatient.phone,
          flagged: false,
          noShowStrikes: 0,
        }
      : null);
  const selectedDoctor = doctorOptions.find((d) => d.value === form.values.doctorId)?.label ?? null;
  const branchName =
    branchOptions.find((b) => b.value === form.values.branchId)?.label ?? t('appointments.branch');
  const slotPicked = form.values.startTime != null;

  const dateLabel = (iso: string) => formatDayMonth(new Date(iso), i18n.language, { timeZone: TZ });
  const slotDateLabel = form.values.startTime ? dateLabel(form.values.startTime) : null;

  // Lab muddati: tanlangan slot (yo'q bo'lsa — tanlangan sana) lab kelish sanasidan oldin bo'lsa ogohlantirish.
  const compareIso = form.values.startTime ?? `${dateParam}T00:00:00+05:00`;
  const lateLab = (bookingCtx?.openLabOrders ?? []).find(
    (l) => l.expectedDate != null && new Date(l.expectedDate) > new Date(compareIso),
  );

  if (done) {
    return (
      <ModalSheet
        opened
        onClose={onClose}
        title={t('booking.done_title')}
        closeLabel={t('calendar.panel_close')}
        actions={
          <Button variant="primary" onClick={onClose}>
            {t('calendar.panel_close')}
          </Button>
        }
      >
        <b>{selectedPatient?.fullName}</b>
        <span className={styles.summary}>
          {selectedDoctor} · {slotDateLabel}{' '}
          {form.values.startTime ? slotTimeLabel(form.values.startTime) : ''}
        </span>
      </ModalSheet>
    );
  }

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={t('booking.title')}
      closeLabel={t('calendar.panel_close')}
      size={960}
      closeOnClickOutside={false}
      actions={
        <>
          <span className={styles.summary}>
            {slotPicked && selectedPatient != null && form.values.startTime ? (
              <>
                <b>{selectedPatient.fullName}</b> · {selectedDoctor} ·{' '}
                <b>
                  {slotDateLabel} {slotTimeLabel(form.values.startTime)}
                  {form.values.endTime ? `–${slotTimeLabel(form.values.endTime)}` : ''}
                </b>
              </>
            ) : (
              t('booking.summary_empty')
            )}
          </span>
          {error != null && (
            <span role="alert" className={styles.error}>
              {error}
            </span>
          )}
          <Button variant="default" onClick={onClose}>
            {t('booking.cancel')}
          </Button>
          <Button variant="primary" disabled={createMut.isPending || !slotPicked} onClick={submit}>
            {t('booking.submit')}
          </Button>
        </>
      }
    >
      <div className={styles.body}>
        <div className={styles.left}>
          <section className={styles.card} aria-labelledby="bk-patient">
            <h2 className={styles.cardTitle} id="bk-patient">
              <span className={styles.step}>1</span> · {t('booking.patient_h')}
            </h2>
            {needsBranchSelect && (
              <Select
                key="branch-select"
                label={t('appointments.branch')}
                placeholder={t('appointments.branch')}
                searchable
                data={branchOptions}
                {...form.getInputProps('branchId')}
              />
            )}
            <Select
              key="patient-select"
              placeholder={t('appointments.patient')}
              aria-label={t('appointments.patient')}
              searchable
              data={patients}
              searchValue={patientSearch}
              onSearchChange={setPatientSearch}
              {...form.getInputProps('patientId')}
            />
            {selectedPatient != null && (
              <div className={styles.patientCard}>
                <b>{selectedPatient.fullName}</b>
                {selectedPatient.phone && (
                  <span className={styles.subtitle}>{selectedPatient.phone}</span>
                )}
                {selectedPatient.flagged && (
                  <Alert color="red" variant="light" icon={<AlertTriangle size={16} />}>
                    {t('appointments.patient_flagged', { count: selectedPatient.noShowStrikes })}
                  </Alert>
                )}
                {plan != null && (
                  <div className={styles.chips}>
                    <span className={styles.subtitle}>
                      {t('booking.plan_suggest', {
                        plan: plan.planTitle,
                        n: plan.sequence,
                        stage: plan.serviceName,
                      })}
                    </span>
                    <Button variant="default" onClick={applyPlan}>
                      {t('booking.plan_apply')}
                    </Button>
                  </div>
                )}
              </div>
            )}
            {hasPermission('patient.create') && (
              <Button variant="default" onClick={() => navigate('/patients/new')}>
                {t('booking.new_patient')}
              </Button>
            )}
          </section>

          <section className={styles.card} aria-labelledby="bk-service">
            <h2 className={styles.cardTitle} id="bk-service">
              <span className={styles.step}>2</span> · {t('booking.service_h')}
            </h2>
            <div className={styles.chips}>
              {(servicesData ?? []).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.choice}
                  aria-pressed={form.values.serviceIds.includes(s.id)}
                  onClick={() => toggleService(s.id)}
                >
                  <b>{s.nameUz}</b>
                  <span className={styles.choiceMeta}>
                    {s.durationMinutes} {t('booking.minutes_short')}
                    {priceByService.has(s.id) &&
                      ` · ${
                        priceByService.get(s.id) === null
                          ? t('appointments.price_unset')
                          : formatCurrency(priceByService.get(s.id) as number, t)
                      }`}
                  </span>
                </button>
              ))}
            </div>
            {slotMinutes > 0 && (
              <span className={styles.subtitle}>
                {t('booking.total', { minutes: slotMinutes })}
                {totalPrice > 0 &&
                  ` · ${formatCurrency(totalPrice, t)} (${t('appointments.price_branch')})`}
                {hasUnpriced && ` · ${t('appointments.price_partial')}`}
              </span>
            )}
          </section>

          <section className={styles.card} aria-labelledby="bk-doctor">
            <h2 className={styles.cardTitle} id="bk-doctor">
              <span className={styles.step}>3</span> · {t('booking.doctor_h')}
            </h2>
            <div className={styles.chips}>
              {doctorOptions.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  className={styles.choice}
                  aria-pressed={form.values.doctorId === d.value}
                  onClick={() => form.setFieldValue('doctorId', d.value)}
                >
                  <b>{d.label}</b>
                </button>
              ))}
            </div>
          </section>
        </div>

        <section className={`${styles.card} ${styles.right}`} aria-labelledby="bk-time">
          <h2 className={styles.cardTitle} id="bk-time">
            <span className={styles.step}>4</span> · {t('booking.time_h')}
            {selectedDoctor ? ` — ${selectedDoctor}` : ''}
            {slotMinutes > 0 ? `, ${slotMinutes} ${t('booking.minutes_short')}` : ''}
          </h2>
          <DatePickerInput
            label={t('appointments.date')}
            valueFormat="DD.MM.YYYY"
            value={form.values.date}
            onChange={(d) => form.setFieldValue('date', d ?? new Date())}
          />
          <SlotPicker
            doctorId={form.values.doctorId}
            branchId={form.values.branchId}
            dateKey={dateParam}
            slotMinutes={slotMinutes}
            value={form.values.startTime}
            preferredTime={initialTime}
            onChange={(start, end) => {
              form.setFieldValue('startTime', start || null);
              form.setFieldValue('endTime', end || null);
            }}
          />

          {lateLab != null && lateLab.expectedDate != null && (
            <div role="note" className={styles.note}>
              <AlertTriangle size={20} aria-hidden />
              <span>
                {t('booking.lab_warning', {
                  lab: lateLab.labName,
                  date: dateLabel(lateLab.expectedDate),
                })}
              </span>
            </div>
          )}

          <div className={styles.preview}>
            <b>{t('booking.reminder_title')}</b>
            <span className={styles.previewText}>
              {slotPicked && selectedPatient != null && form.values.startTime
                ? t('booking.reminder_text', {
                    name: selectedPatient.fullName.split(' ')[0],
                    date: slotDateLabel,
                    time: slotTimeLabel(form.values.startTime),
                    doctor: selectedDoctor ?? '',
                    branch: branchName,
                  })
                : t('booking.reminder_empty')}
            </span>
          </div>
        </section>
      </div>
    </ModalSheet>
  );
}
