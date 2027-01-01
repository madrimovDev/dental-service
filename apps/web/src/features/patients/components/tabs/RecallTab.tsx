import { StateView, StatusPill } from '@dental/ui';
import { Button, Group, Paper, Stack, Table } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RecallDialog } from '@/features/recalls/components/RecallDialog.tsx';
import { usePatientRecalls } from '@/features/recalls/recalls.api.ts';
import { recallReasonLabelKey, recallStatusLabelKey } from '@/features/recalls/recalls.mappers.ts';
import type { RecallDto } from '@/features/recalls/recalls.types.ts';
import { useAuthStore } from '@/stores/auth-store.ts';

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
  const { t } = useTranslation();
  const { hasPermission } = useAuthStore();
  const canManage = hasPermission('recall.manage');
  const query = usePatientRecalls(patientId);
  const [adding, setAdding] = useState(false);

  const rows = query.data ?? [];

  return (
    <Stack gap="md">
      <Paper withBorder p="md" radius="var(--radius-card)">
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
          <StateView status="empty" title={t('recall.tab.empty')} />
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('recall.col.reason')}</Table.Th>
                <Table.Th>{t('recall.col.due')}</Table.Th>
                <Table.Th>{t('recall.col.status')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>{t(recallReasonLabelKey(r.reason))}</Table.Td>
                  <Table.Td>{r.dueDate}</Table.Td>
                  <Table.Td>
                    <StatusPill status={statusTone(r.status)}>
                      {t(recallStatusLabelKey(r.status))}
                    </StatusPill>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      {canManage && (
        <Group justify="flex-end">
          <Button leftSection={<IconPlus size={16} />} onClick={() => setAdding(true)}>
            {t('recall.tab.create')}
          </Button>
        </Group>
      )}
      {adding && <RecallDialog patientId={patientId} opened onClose={() => setAdding(false)} />}
    </Stack>
  );
}
