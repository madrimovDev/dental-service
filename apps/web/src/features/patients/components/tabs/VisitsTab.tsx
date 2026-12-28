import type { PatientVisit } from '@dental/api-client';
import { Button, StateView, StatusPill } from '@dental/ui';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { SectionCard, SectionTable } from '@/components/SectionTable';
import { useAuthStore } from '@/stores/auth-store.ts';
import { usePatientVisits } from '../../patients.api';
import { formatVisitTime } from '../../patients.mappers';

const PILL: Record<PatientVisit['status'], 'planned' | 'confirmed' | 'active' | 'done' | 'failed'> =
  {
    scheduled: 'planned',
    confirmed: 'confirmed',
    in_progress: 'active',
    completed: 'done',
    no_show: 'failed',
    cancelled: 'done',
  };

export function VisitsTab({ patientId }: { patientId: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission } = useAuthStore();
  const query = usePatientVisits(patientId);

  return (
    <SectionCard
      title={t('patientCard.section.visits')}
      actions={
        hasPermission('appointment.create') && (
          <Button
            variant="primary"
            onClick={() => navigate(`/appointments/new?patientId=${patientId}`)}
          >
            {t('patientCard.visits.book')}
          </Button>
        )
      }
    >
      {query.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => query.refetch()}
        />
      ) : query.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : (query.data?.length ?? 0) === 0 ? (
        <StateView status="empty" title={t('patientCard.empty')} />
      ) : (
        <SectionTable
          columns={[
            { label: t('common.date'), width: '170px' },
            { label: t('visit_note.doctor'), width: 'minmax(0, 1fr)' },
            { label: t('patientCard.visits.status'), width: '160px' },
          ]}
          rows={(query.data ?? []).map((v) => ({
            key: v.id,
            cells: [
              formatVisitTime(v.date, i18n.language, t),
              v.doctorName,
              <StatusPill key="status" status={PILL[v.status]}>
                {t(`appointments.status.${v.status}`)}
              </StatusPill>,
            ],
          }))}
        />
      )}
    </SectionCard>
  );
}
