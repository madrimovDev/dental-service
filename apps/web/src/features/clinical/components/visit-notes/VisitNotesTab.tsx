import type { Diagnosis } from '@dental/api-client';
import { StateView, StatusPill } from '@dental/ui';
import { ActionIcon, Button, Group } from '@mantine/core';
import { IconChevronDown, IconChevronUp, IconPencil, IconPlus } from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { SectionCard, SectionTable } from '@/components/SectionTable';
import { useDoctors } from '@/features/appointments/appointments.api';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useDiagnoses, useVisitNotes } from '../../clinical.api';
import { toVisitNoteVM } from '../../clinical.mappers';
import { useClinicalAuthor } from '../../clinical-author';
import { VisitNoteDetails } from './VisitNoteDetails';

type Props = { patientId: string };

/**
 * Vizit yozuvlari ro'yxati. UI-D4: yaratish/tahrirlash modal EMAS — alohida sahifa
 * (`/patients/:id/visits/new`, `/patients/:id/visits/:visitId/edit`).
 */
export function VisitNotesTab({ patientId }: Props) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission } = useAuthStore();
  const [expanded, setExpanded] = useState<string | null>(null);
  const canEdit = hasPermission('medical_record.edit');
  // FX-155 review: yangi yozuv muallifi shifokor bo'lishi shart (yoki `medical_record.on_behalf`).
  const author = useClinicalAuthor('medical_record.on_behalf');
  const canCreate = canEdit && author.canAuthor;

  const notesQuery = useVisitNotes(patientId);
  const diagnosesQuery = useDiagnoses();
  const doctorsQuery = useDoctors(undefined, { enabled: hasPermission('appointment.view') });
  const doctorNames = new Map((doctorsQuery.data ?? []).map((d) => [d.id, d.name]));

  const diagnosisMap = useMemo(() => {
    const map = new Map<string, Diagnosis>();
    for (const d of diagnosesQuery.data ?? []) map.set(d.id, d);
    return map;
  }, [diagnosesQuery.data]);

  return (
    <SectionCard
      title={t('patientCard.section.visits')}
      actions={
        canCreate && (
          <Button
            h={44}
            leftSection={<IconPlus size={16} />}
            onClick={() => navigate(`/patients/${patientId}/visits/new`)}
          >
            {t('visit_note.create')}
          </Button>
        )
      }
    >
      {notesQuery.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => notesQuery.refetch()}
        />
      ) : notesQuery.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : (notesQuery.data?.length ?? 0) === 0 ? (
        <StateView status="empty" title={t('patientCard.empty')} />
      ) : (
        <SectionTable
          columns={[
            { label: t('common.date'), width: '150px' },
            { label: t('visit_note.doctor'), width: '180px' },
            { label: t('visitNote.diagnosis'), width: 'minmax(0, 1fr)' },
            { label: t('patientCard.visits.status'), width: '130px' },
            { label: '', width: '96px', end: true },
          ]}
          rows={(notesQuery.data ?? []).map((note) => {
            const vm = toVisitNoteVM(note, diagnosisMap, i18n.language === 'ru' ? 'ru' : 'uz');
            const isExpanded = expanded === note.id;
            return {
              key: note.id,
              cells: [
                vm.visitDateText,
                doctorNames.get(note.doctorId),
                vm.diagnoses.join(', ') || '—',
                <StatusPill key="status" status={note.signedAt ? 'done' : 'active'}>
                  {t(note.signedAt ? 'visit_note.status_signed' : 'visit_note.status_draft')}
                </StatusPill>,
                <Group key="actions" gap={4} justify="flex-end" wrap="nowrap">
                  {canEdit && (
                    <ActionIcon
                      size={44}
                      variant="subtle"
                      aria-label={t('visit_note.edit')}
                      onClick={() => navigate(`/patients/${patientId}/visits/${note.id}/edit`)}
                    >
                      <IconPencil size={18} />
                    </ActionIcon>
                  )}
                  <ActionIcon
                    size={44}
                    variant="subtle"
                    aria-label={t('common.view')}
                    aria-expanded={isExpanded}
                    onClick={() => setExpanded(isExpanded ? null : note.id)}
                  >
                    {isExpanded ? <IconChevronUp size={18} /> : <IconChevronDown size={18} />}
                  </ActionIcon>
                </Group>,
              ],
              below: isExpanded && (
                <VisitNoteDetails patientId={patientId} noteId={note.id} vm={vm} />
              ),
            };
          })}
        />
      )}
    </SectionCard>
  );
}
