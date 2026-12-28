import { Button, ModalSheet } from '@dental/ui';
import { Radio, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDayMonth } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useCancelAppointment } from '../appointments.api';
import { appointmentErrorKey, localTimeLabel } from '../appointments.mappers';
import type { Appointment } from '../appointments.types';

const REASONS = ['patient', 'doctor', 'mistake'] as const;

export function CancelDialog({
  appointment,
  patientName,
  onClose,
  onSuccess,
  onRebook,
}: {
  appointment: Appointment;
  patientName: string;
  onClose: () => void;
  onSuccess: () => void;
  onRebook?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const canCreate = useAuthStore().hasPermission('appointment.create');
  const [reason, setReason] = useState<(typeof REASONS)[number] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const cancelMut = useCancelAppointment();

  const submit = () => {
    if (reason == null) return;
    setError(null);
    cancelMut.mutate(
      { id: appointment.id, reason: t(`calendar.cancel_reason.${reason}`) },
      {
        onSuccess: () => {
          setDone(true);
          onSuccess();
        },
        onError: (err) => setError(t(appointmentErrorKey(err))),
      },
    );
  };

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={t(done ? 'calendar.cancelled_title' : 'calendar.cancel_title')}
      closeLabel={t('calendar.panel_close')}
      actions={
        done ? (
          <>
            {onRebook != null && canCreate && (
              <Button variant="default" onClick={onRebook}>
                {t('calendar.rebook')}
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              {t('calendar.panel_close')}
            </Button>
          </>
        ) : (
          <>
            {error != null && (
              <Text role="alert" c="red" size="sm">
                {error}
              </Text>
            )}
            <Button variant="default" onClick={onClose}>
              {t('common.back')}
            </Button>
            <Button
              variant="danger"
              disabled={reason == null || cancelMut.isPending}
              onClick={submit}
            >
              {t('calendar.action_cancel')}
            </Button>
          </>
        )
      }
    >
      <Text fw={600}>{patientName}</Text>
      <Text size="sm">
        {formatDayMonth(new Date(appointment.startTime), i18n.language, {
          timeZone: 'Asia/Tashkent',
        })}
        , {localTimeLabel(appointment.startTime)}
      </Text>
      {!done && (
        <Radio.Group
          label={t('appointments.cancel_reason')}
          value={reason}
          onChange={(v) => setReason(v as (typeof REASONS)[number])}
        >
          <Stack gap="xs" mt="xs">
            {REASONS.map((r) => (
              <Radio key={r} value={r} label={t(`calendar.cancel_reason.${r}`)} />
            ))}
          </Stack>
        </Radio.Group>
      )}
    </ModalSheet>
  );
}
