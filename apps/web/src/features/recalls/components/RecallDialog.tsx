import { ModalSheet, StateView } from '@dental/ui';
import { Button, Chip, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCreateRecall, usePatientRecalls, useUpdateRecall } from '../recalls.api.ts';
import { localToday } from '../recalls.mappers.ts';

const TERMS = ['3', '6', '12', 'none'] as const;
const REASONS = ['exam', 'cleaning', 'implant'] as const;

function addMonths(isoDate: string, months: number) {
  const [y = 0, m = 1, d = 1] = isoDate.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

function ChipChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Text size="sm" fw={600} mb={6}>
        {label}
      </Text>
      <Chip.Group multiple={false} value={value} onChange={(v) => onChange(v as string)}>
        <Group gap="xs">
          {options.map((o) => (
            <Chip key={o.value} value={o.value}>
              {o.label}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </div>
  );
}

export function RecallDialog({
  patientId,
  opened,
  onClose,
}: {
  patientId: string;
  opened: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const recalls = usePatientRecalls(patientId);
  const create = useCreateRecall();
  const update = useUpdateRecall();
  const [term, setTerm] = useState<string>('6');
  const [reason, setReason] = useState<string>('exam');

  const openPreventive = recalls.data?.find(
    (r) => r.reason === 'preventive' && (r.status === 'pending' || r.status === 'contacted'),
  );
  const never = term === 'none';
  const nothingToClose = never && recalls.isSuccess && !openPreventive;

  const done = {
    onSuccess: () => {
      notifications.show({ color: 'green', message: t('recall.dialog.saved') });
      onClose();
    },
  };

  const submit = () => {
    if (!recalls.isSuccess) return;
    if (never) {
      if (openPreventive) {
        update.mutate({ id: openPreventive.id, body: { status: 'dismissed' } }, done);
      }
      return;
    }
    const dueDate = addMonths(localToday(), Number(term));
    const notes = t(`recall.dialog.reason_${reason}`);
    if (reason === 'implant') {
      create.mutate({ patientId, reason: 'post_op_check', dueDate, notes }, done);
    } else if (openPreventive) {
      update.mutate({ id: openPreventive.id, body: { status: 'pending', dueDate, notes } }, done);
    } else {
      create.mutate({ patientId, reason: 'preventive', dueDate, notes }, done);
    }
  };

  return (
    <ModalSheet
      opened={opened}
      onClose={onClose}
      title={t('recall.title')}
      closeLabel={t('common.close')}
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            onClick={submit}
            disabled={!recalls.isSuccess || nothingToClose}
            loading={create.isPending || update.isPending}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      {recalls.isError && (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => void recalls.refetch()}
        />
      )}
      <ChipChoice
        label={t('recall.dialog.term')}
        options={TERMS.map((v) => ({ value: v, label: t(`recall.dialog.term_${v}`) }))}
        value={term}
        onChange={setTerm}
      />
      {never ? (
        <Text size="sm" c="var(--ink-3)">
          {t(nothingToClose ? 'recall.dialog.none_empty' : 'recall.dialog.none_note')}
        </Text>
      ) : (
        <ChipChoice
          label={t('recall.dialog.reason')}
          options={REASONS.map((v) => ({ value: v, label: t(`recall.dialog.reason_${v}`) }))}
          value={reason}
          onChange={setReason}
        />
      )}
    </ModalSheet>
  );
}
