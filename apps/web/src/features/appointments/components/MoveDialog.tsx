import { Button, ModalSheet } from '@dental/ui';
import { Group, Select, Text, TextInput } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { localDateParam } from '@/features/schedule/schedule.mappers';
import { formatDayMonth } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useDoctors, useMoveAppointment } from '../appointments.api';
import {
  addDaysToDateKey,
  appointmentErrorKey,
  instantFromDayMinute,
  localDateKey,
  localMinutes,
  localTimeLabel,
} from '../appointments.mappers';
import type { Appointment } from '../appointments.types';
import { SlotPicker } from './SlotPicker';

export function MoveDialog({
  appointment,
  patientName,
  onClose,
  onSuccess,
}: {
  appointment: Appointment;
  patientName: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { t, i18n } = useTranslation();
  const canViewSchedule = useAuthStore().hasPermission('schedule.view');
  const todayKey = localDateKey(new Date().toISOString());
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  const currentKey = localDateKey(appointment.startTime);
  const durationMs =
    new Date(appointment.endTime).getTime() - new Date(appointment.startTime).getTime();

  const [doctorId, setDoctorId] = useState(appointment.doctorId);
  const [dateKey, setDateKey] = useState(currentKey < todayKey ? todayKey : currentKey);
  const [start, setStart] = useState<string | null>(null);
  const [time, setTime] = useState(() => localTimeLabel(appointment.startTime));
  const [error, setError] = useState<string | null>(null);
  const { data: doctors } = useDoctors(appointment.branchId);
  const moveMut = useMoveAppointment();

  const [hours, minutes] = time.split(':').map(Number);
  const startTime = canViewSchedule
    ? start
    : time && instantFromDayMinute(dateKey, (hours ?? 0) * 60 + (minutes ?? 0));
  const unchanged =
    !startTime ||
    (doctorId === appointment.doctorId &&
      dateKey === currentKey &&
      localMinutes(startTime) === localMinutes(appointment.startTime));

  const save = () => {
    if (!startTime) return;
    setError(null);
    moveMut.mutate(
      {
        id: appointment.id,
        startTime,
        endTime: new Date(new Date(startTime).getTime() + durationMs).toISOString(),
        ...(doctorId !== appointment.doctorId ? { doctorId } : {}),
      },
      {
        onSuccess: () => {
          onSuccess();
          onClose();
        },
        onError: (err) => setError(t(appointmentErrorKey(err))),
      },
    );
  };

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={t('appointments.move_title')}
      closeLabel={t('calendar.panel_close')}
      actions={
        <>
          {error != null && (
            <Text role="alert" c="red" size="sm">
              {error}
            </Text>
          )}
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" disabled={unchanged || moveMut.isPending} onClick={save}>
            {t('appointments.move_apply')}
          </Button>
        </>
      }
    >
      <Text fw={600}>{patientName}</Text>
      <Text size="sm">
        {t('appointments.move_current')}:{' '}
        {formatDayMonth(new Date(appointment.startTime), i18n.language, {
          timeZone: 'Asia/Tashkent',
        })}
        , {localTimeLabel(appointment.startTime)}
      </Text>
      <Select
        label={t('appointments.move_doctor')}
        data={(doctors ?? []).map((d) => ({ value: d.id, label: d.name }))}
        value={doctorId}
        onChange={(v) => {
          if (!v) return;
          setDoctorId(v);
          setStart(null);
        }}
        allowDeselect={false}
      />
      <Group gap="xs" align="flex-end">
        {[
          { key: todayKey, label: t('appointments.today') },
          { key: tomorrowKey, label: t('appointments.tomorrow') },
        ].map((d) => (
          <Button
            key={d.key}
            variant={dateKey === d.key ? 'primary' : 'default'}
            aria-pressed={dateKey === d.key}
            onClick={() => {
              setDateKey(d.key);
              setStart(null);
            }}
          >
            {d.label}
          </Button>
        ))}
        <DatePickerInput
          aria-label={t('appointments.date')}
          valueFormat="DD.MM.YYYY"
          minDate={new Date()}
          value={new Date(`${dateKey}T12:00:00+05:00`)}
          onChange={(d) => {
            if (!d) return;
            setDateKey(localDateParam(d));
            setStart(null);
          }}
        />
      </Group>
      {canViewSchedule ? (
        <SlotPicker
          doctorId={doctorId}
          branchId={appointment.branchId}
          dateKey={dateKey}
          slotMinutes={Math.round(durationMs / 60_000)}
          value={start}
          excludeAppointmentId={appointment.id}
          onChange={(s) => setStart(s || null)}
        />
      ) : (
        <TextInput
          type="time"
          step={900}
          label={t('appointments.move_time')}
          value={time}
          onChange={(e) => setTime(e.currentTarget.value)}
        />
      )}
    </ModalSheet>
  );
}
