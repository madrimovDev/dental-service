import { ModalSheet } from '@dental/ui';
import { Button, Group, Text, Textarea } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BookingRequestRow, useDeclineBookingRequest } from '../../reception.api.ts';

export function formatRequestedStart(iso: string) {
  return new Date(iso).toLocaleString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DeclineRequestDialog({
  request,
  onClose,
}: {
  request: BookingRequestRow;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const decline = useDeclineBookingRequest();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(false);

  const submit = () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setReasonError(true);
      return;
    }
    decline.mutate({ id: request.id, reason: trimmed });
    onClose();
  };

  const rows = [
    [t('queue.patient'), request.patientName ?? t('receptionToday.patient_unknown')],
    [t('telegramRequests.requested_time'), formatRequestedStart(request.requestedStart)],
  ];

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={t('telegramRequests.decline_title')}
      closeLabel={t('common.close')}
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('telegramRequests.cancel')}
          </Button>
          <Button color="red" onClick={submit}>
            {t('telegramRequests.decline_submit')}
          </Button>
        </>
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
      <Textarea
        label={t('telegramRequests.reason_label')}
        value={reason}
        maxLength={300}
        autosize
        minRows={2}
        error={reasonError ? t('telegramRequests.reason_required') : undefined}
        onChange={(e) => {
          setReason(e.currentTarget.value);
          setReasonError(false);
        }}
      />
      <Text size="sm" c="var(--ink-3)">
        {t('telegramRequests.decline_note')}
      </Text>
    </ModalSheet>
  );
}
