import { Button, StateView, StatusPill } from '@dental/ui';
import { Group, Stack } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RecallDialog } from '@/features/recalls/components/RecallDialog.tsx';
import { usePatientRecalls } from '@/features/recalls/recalls.api.ts';
import { recallReasonLabelKey, recallStatusLabelKey } from '@/features/recalls/recalls.mappers.ts';
import type { RecallDto } from '@/features/recalls/recalls.types.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { formatVisitDay } from '../../patients.mappers';
import classes from './FamilyTab.module.css';

function statusTone(status: RecallDto['status']): 'neutral' | 'warning' | 'success' | 'info' {
  switch (status) {
    case 'contacted':
      return 'info';
    case 'scheduled':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'neutral';
  }
}

export function RecallTab({ patientId }: { patientId: string }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuthStore();
  const canManage = hasPermission('recall.manage');
  const query = usePatientRecalls(patientId);
  const [adding, setAdding] = useState(false);

  const rows = query.data ?? [];

  return (
    <Stack gap="md">
      {query.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : query.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => query.refetch()}
        />
      ) : rows.length === 0 ? (
        <p className={classes.empty}>{t('recall.tab.empty')}</p>
      ) : (
        <ul className={classes.list}>
          {rows.map((r) => (
            <li key={r.id} className={classes.row}>
              <div className={classes.main}>
                <span className={classes.name}>{t(recallReasonLabelKey(r.reason))}</span>
                <span className={classes.meta}>{formatVisitDay(r.dueDate, i18n.language, t)}</span>
              </div>
              <StatusPill status={statusTone(r.status)}>
                {t(recallStatusLabelKey(r.status))}
              </StatusPill>
            </li>
          ))}
        </ul>
      )}

      {canManage && (
        <Group justify="flex-end">
          <Button variant="primary" onClick={() => setAdding(true)}>
            {t('recall.tab.create')}
          </Button>
        </Group>
      )}
      {adding && <RecallDialog patientId={patientId} opened onClose={() => setAdding(false)} />}
    </Stack>
  );
}
