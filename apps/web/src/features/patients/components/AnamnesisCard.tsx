import { Button } from '@dental/ui';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { useConfirmMedicalRecord, useMedicalRecord } from '../patients.api';
import { formatVisitDay } from '../patients.mappers';
import classes from './PatientCard.module.css';

const ANAMNESIS_STALE_DAYS = 90;

export function AnamnesisCard({
  patientId,
  canEdit,
  locked,
}: {
  patientId: string;
  canEdit: boolean;
  locked: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { data: record } = useMedicalRecord(patientId);
  const confirmMut = useConfirmMedicalRecord(patientId);

  if (!record) return null;

  const confirmedAt = record.confirmedAt ?? null;
  const stale =
    confirmedAt == null ||
    Date.now() - new Date(confirmedAt).getTime() >= ANAMNESIS_STALE_DAYS * 86_400_000;

  return (
    <div className={classes.anamnesis}>
      <span className={stale ? classes.warn : classes.muted}>
        {confirmedAt == null
          ? t('patientCard.anamnesis.never')
          : t(stale ? 'patientCard.anamnesis.stale' : 'patientCard.anamnesis.confirmed_on', {
              date: formatVisitDay(confirmedAt, i18n.language, t),
            })}
      </span>
      {canEdit && (
        <Button
          disabled={locked || confirmMut.isPending}
          onClick={() =>
            confirmMut.mutate(undefined, {
              onSuccess: () =>
                notifications.show({ message: t('patientCard.anamnesis.confirmed_toast') }),
            })
          }
        >
          {t('patientCard.anamnesis.confirm')}
        </Button>
      )}
    </div>
  );
}
