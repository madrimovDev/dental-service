import { ModalSheet } from '@dental/ui';
import { Button, Chip, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePatientNoShowStrikes } from '@/features/patients/patients.api';
import { useAuthStore } from '@/stores/auth-store.ts';
import type { Appointment } from '../appointments.types';
import { useMarkNoShow } from '../no-show.api';

const REASONS = ['silent', 'sick', 'forgot', 'other'] as const;

export function NoShowDialog({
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
  onRebook: () => void;
}) {
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  const strikes = usePatientNoShowStrikes(appointment.patientId, hasPermission('patient.view'));
  const markNoShow = useMarkNoShow();
  const [reason, setReason] = useState<string>('silent');
  const [excused, setExcused] = useState(false);
  const [done, setDone] = useState(false);

  const counts =
    appointment.status === 'in_progress' || new Date(appointment.startTime).getTime() <= Date.now();
  const previous = strikes.data?.activeCount;

  const submit = () =>
    markNoShow.mutate(
      {
        id: appointment.id,
        patientId: appointment.patientId,
        reason: t(`noShow.reason_${reason}`),
        excused: counts && excused,
      },
      {
        onSuccess: ({ waiveFailed }) => {
          if (waiveFailed) {
            notifications.show({ color: 'red', message: t('noShow.waive_failed') });
          } else {
            const recorded = counts && !excused;
            notifications.show({
              color: 'green',
              title: t('noShow.done'),
              message: !recorded
                ? t('noShow.not_recorded')
                : previous != null && t('noShow.recorded', { n: previous + 1 }),
            });
          }
          onSuccess();
          if (hasPermission('appointment.create')) setDone(true);
          else onClose();
        },
      },
    );

  const rows = [
    [t('queue.patient'), patientName],
    [
      t('noShow.time'),
      new Date(appointment.startTime).toLocaleString('uz-UZ', {
        timeZone: 'Asia/Tashkent',
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    ],
    ...(done ? [] : [[t('noShow.previous'), previous ?? '—']]),
  ];

  const choice = (
    label: string,
    value: string,
    onChange: (v: string) => void,
    options: [string, string][],
  ) => (
    <div>
      <Text size="sm" fw={600} mb={6}>
        {label}
      </Text>
      <Chip.Group multiple={false} value={value} onChange={(v) => onChange(v as string)}>
        <Group gap="xs">
          {options.map(([v, text]) => (
            <Chip key={v} value={v}>
              {text}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </div>
  );

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={t(done ? 'noShow.done' : 'noShow.title')}
      closeLabel={t('common.close')}
      actions={
        done ? (
          <>
            <Button variant="default" onClick={onRebook}>
              {t('calendar.rebook')}
            </Button>
            <Button onClick={onClose}>{t('common.close')}</Button>
          </>
        ) : (
          <>
            <Button variant="default" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button color="red" onClick={submit} loading={markNoShow.isPending}>
              {t('noShow.submit')}
            </Button>
          </>
        )
      }
    >
      {rows.map(([label, value]) => (
        <Group key={label} justify="space-between">
          <Text size="sm" c="var(--ink-3)">
            {label}
          </Text>
          <Text size="sm" fw={600}>
            {value}
          </Text>
        </Group>
      ))}
      {!done && (
        <>
          {choice(
            t('noShow.reason'),
            reason,
            setReason,
            REASONS.map((v) => [v, t(`noShow.reason_${v}`)]),
          )}
          {counts ? (
            choice(t('noShow.count'), excused ? 'no' : 'yes', (v) => setExcused(v === 'no'), [
              ['yes', t('noShow.count_yes')],
              ['no', t('noShow.count_no')],
            ])
          ) : (
            <Text size="sm" c="var(--ink-3)">
              {t('noShow.future_note')}
            </Text>
          )}
        </>
      )}
    </ModalSheet>
  );
}
