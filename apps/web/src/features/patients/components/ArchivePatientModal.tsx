import { Button, ModalSheet } from '@dental/ui';
import { notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import { useArchivePatient } from '../patients.api';

export function ArchivePatientModal({
  patient,
  onClose,
}: {
  patient: { id: string; fullName: string } | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const archive = useArchivePatient();

  return (
    <ModalSheet
      opened={patient !== null}
      onClose={onClose}
      title={t('patients.archive.title')}
      closeLabel={t('common.close')}
      size={440}
      actions={
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button
            variant="danger"
            disabled={archive.isPending}
            onClick={() =>
              patient &&
              archive.mutate(patient.id, {
                onSuccess: () => {
                  notifications.show({ message: t('patients.archive.done') });
                  onClose();
                },
              })
            }
          >
            {t('patients.archive.confirm')}
          </Button>
        </>
      }
    >
      <b>{patient?.fullName}</b>
      <span>{t('patients.archive.hint')}</span>
    </ModalSheet>
  );
}
