import { Button } from '@dental/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMarkRecallContacted, useUpdateRecall } from '@/features/recalls/recalls.api';
import { appendCallResult, daysFromToday } from '@/features/recalls/recalls.mappers';
import type { PatientListItem } from '../patients.types';
import classes from './PatientsListScreen.module.css';

const LATER = [
  { key: 'tomorrow', days: 1 },
  { key: 'week', days: 7 },
  { key: 'month', days: 30 },
];

export function CallResultStrip({
  patient,
  canBook,
  onClose,
}: {
  patient: PatientListItem;
  canBook: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState<'result' | 'later' | 'booking'>('result');
  const contacted = useMarkRecallContacted();
  const update = useUpdateRecall();
  const recall = patient.recall;
  const pending = contacted.isPending || update.isPending;
  if (!recall) return null;

  const notes = (key: string) => appendCallResult(recall.notes, t(`patientsList.call.${key}`));

  return (
    <div className={classes.callStrip}>
      <b>
        {step === 'booking'
          ? t('patientsList.call.saved')
          : t(step === 'later' ? 'patientsList.call.when' : 'patientsList.call.title', {
              name: patient.fullName,
            })}
      </b>
      {step === 'result' && (
        <>
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              contacted.mutate(
                { id: recall.id, notes: notes('coming') },
                { onSuccess: () => (canBook ? setStep('booking') : onClose()) },
              )
            }
          >
            {t('patientsList.call.coming')}
          </Button>
          <Button size="sm" disabled={pending} onClick={() => setStep('later')}>
            {t('patientsList.call.later')}
          </Button>
          <Button
            size="sm"
            disabled={pending}
            onClick={() =>
              update.mutate(
                { id: recall.id, body: { notes: notes('no_answer') } },
                { onSuccess: onClose },
              )
            }
          >
            {t('patientsList.call.no_answer')}
          </Button>
        </>
      )}
      {step === 'later' &&
        LATER.map(({ key, days }) => (
          <Button
            key={key}
            size="sm"
            disabled={pending}
            onClick={() =>
              update.mutate(
                { id: recall.id, body: { dueDate: daysFromToday(days), notes: notes('later') } },
                { onSuccess: onClose },
              )
            }
          >
            {t(`patientsList.call.${key}`)}
          </Button>
        ))}
      {step === 'booking' && (
        <Button
          size="sm"
          variant="primary"
          onClick={() => navigate(`/appointments/new?patientId=${patient.id}`)}
        >
          {t('patientsList.call.book')}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={onClose}>
        {t('common.close')}
      </Button>
    </div>
  );
}
