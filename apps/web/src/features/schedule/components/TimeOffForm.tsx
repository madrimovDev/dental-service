import type { CreateTimeOffType } from '@dental/api-client';
import { CreateTimeOffType as TimeOffTypeEnum } from '@dental/api-client';
import { Button, ModalSheet } from '@dental/ui';
import { Alert, Select, Textarea } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppointments, useDoctors } from '@/features/appointments/appointments.api';
import { formatDayMonth } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useCreateTimeOff } from '../schedule.api';
import { fullDayRangeToInstants, localDateParam, slotTimeLabel } from '../schedule.mappers';
import { type TimeOffValues, timeOffSchema } from '../schedule.schema';

const TYPE_VALUES: CreateTimeOffType[] = Object.values(TimeOffTypeEnum);

// Dental OS chrome — forma kiritma sirtlari (token-driven, yangi CSS yo'q).
// `borderColor` ATAYIN yo'q: inline border-color Mantine `data-error` qizil
// ramkasini bosib qo'yardi (CLI-179 validatsiya feedback'ini saqlash). Ramka
// rangini DS0 locked theme allaqachon tokenlashtirgan.
const fieldStyles = {
  input: {
    background: 'var(--surface)',
    borderRadius: 'var(--radius-md)',
  } satisfies CSSProperties,
} as const;

export function TimeOffForm({
  doctorId,
  branchId,
  onDone,
}: {
  doctorId: string;
  branchId: string | null;
  onDone: (savedDoctorId?: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const canViewAppointments = useAuthStore().hasPermission('appointment.view');
  const { data: doctors } = useDoctors();
  const createMut = useCreateTimeOff();

  const form = useForm<TimeOffValues>({
    initialValues: {
      doctorId,
      branchId,
      type: 'vacation',
      startDate: new Date(),
      endDate: new Date(),
      reason: '',
    },
    validate: zod4Resolver(timeOffSchema),
  });

  const typeOptions = TYPE_VALUES.map((v) => ({ value: v, label: t(`time_off.type.${v}`) }));

  const { startDate, endDate } = form.values;
  const range =
    endDate >= startDate
      ? fullDayRangeToInstants(localDateParam(startDate), localDateParam(endDate))
      : null;
  const { data: appointments } = useAppointments(
    {
      branchId: branchId ?? undefined,
      from: range?.startAt ?? '',
      to: range?.endAt ?? '',
    },
    { enabled: canViewAppointments && range != null },
  );
  const active = (appointments ?? []).filter(
    (a) =>
      a.doctorId === form.values.doctorId &&
      ['scheduled', 'confirmed', 'in_progress'].includes(a.status),
  );

  const submit = form.onSubmit((values) => {
    const { startAt, endAt } = fullDayRangeToInstants(
      localDateParam(values.startDate),
      localDateParam(values.endDate),
    );
    createMut.mutate(
      {
        doctorId: values.doctorId,
        branchId: values.branchId ?? null,
        type: values.type,
        startAt,
        endAt,
        reason: values.reason?.trim() || undefined,
      },
      { onSuccess: () => onDone(values.doctorId) },
    );
  });

  return (
    <ModalSheet
      opened
      onClose={() => onDone()}
      title={t('time_off.add')}
      closeLabel={t('calendar.panel_close')}
      actions={
        <>
          <Button variant="default" onClick={() => onDone()}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" disabled={createMut.isPending} onClick={() => submit()}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <Select
        label={t('schedule.doctor')}
        data={(doctors ?? []).map((d) => ({ value: d.id, label: d.name }))}
        allowDeselect={false}
        styles={fieldStyles}
        {...form.getInputProps('doctorId')}
      />
      <Select
        label={t('time_off.type_label')}
        data={typeOptions}
        allowDeselect={false}
        styles={fieldStyles}
        {...form.getInputProps('type')}
      />
      <DatePickerInput
        label={t('time_off.start_date')}
        valueFormat="DD.MM.YYYY"
        styles={fieldStyles}
        {...form.getInputProps('startDate')}
      />
      <DatePickerInput
        label={t('time_off.end_date')}
        valueFormat="DD.MM.YYYY"
        styles={fieldStyles}
        {...form.getInputProps('endDate')}
      />
      <Textarea
        label={t('time_off.reason')}
        rows={2}
        styles={fieldStyles}
        {...form.getInputProps('reason')}
      />
      {active.length > 0 && (
        <Alert color="yellow" title={t('time_off.active_appointments', { count: active.length })}>
          {active.map((a) => (
            <div key={a.id}>
              {formatDayMonth(new Date(a.startTime), i18n.language, { timeZone: 'Asia/Tashkent' })},{' '}
              {slotTimeLabel(a.startTime)} · {a.patientName}
            </div>
          ))}
        </Alert>
      )}
    </ModalSheet>
  );
}
