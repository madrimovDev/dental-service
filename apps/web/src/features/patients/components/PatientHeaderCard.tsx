import { PatientFlag } from '@dental/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthedObjectUrl } from '@/hooks/useAuthedObjectUrl';
import { formatVisitTime } from '../patients.mappers';
import type { PatientDetail } from '../patients.types';
import classes from './PatientCard.module.css';

type HeaderPatient = Pick<
  PatientDetail,
  'fullName' | 'phone' | 'age' | 'genderLabel' | 'tags' | 'allergies' | 'defaultDiscountPercent'
> & { photoUrl?: string | null };

function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0];
  if (!first) return '?';
  const second = parts[1];
  if (!second) return first.slice(0, 2).toUpperCase();
  return ((first[0] ?? '') + (second[0] ?? '')).toUpperCase();
}

export function PatientHeaderCard({
  patient,
  showDiscount = false,
  nextVisitAt,
  actions,
}: {
  patient: HeaderPatient;
  showDiscount?: boolean;
  nextVisitAt?: string | null;
  actions?: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { src: photoSrc } = useAuthedObjectUrl(patient.photoUrl ?? null);
  const meta = [
    patient.age != null ? t('patientsList.age', { count: patient.age }) : null,
    patient.genderLabel,
    patient.phone,
  ].filter(Boolean);
  const discount = patient.defaultDiscountPercent ?? 0;

  return (
    <div className={classes.header}>
      <div className={classes.avatar} data-testid="patient-avatar">
        {photoSrc ? (
          <img src={photoSrc} alt={patient.fullName} />
        ) : (
          <span aria-hidden>{initials(patient.fullName)}</span>
        )}
      </div>
      <div className={classes.identity}>
        <div className={classes.nameRow}>
          <h1>{patient.fullName}</h1>
          {patient.tags[0] && <span className={classes.tag}>{patient.tags[0]}</span>}
        </div>
        {meta.length > 0 && <span className={classes.meta}>{meta.join(', ')}</span>}
        {patient.allergies.length > 0 && (
          <PatientFlag level="critical">
            {`${t('patientsList.flag_allergy')}: ${patient.allergies.map((a) => a.substance).join(', ')}`}
          </PatientFlag>
        )}
      </div>
      {showDiscount && discount > 0 && (
        <span className={classes.fact} data-testid="patient-discount-badge">
          {t('patientCard.discount')}
          <b>{discount}%</b>
        </span>
      )}
      {nextVisitAt && (
        <span className={classes.fact}>
          {t('patientCard.next_visit')}
          <b>{formatVisitTime(nextVisitAt, i18n.language, t)}</b>
        </span>
      )}
      {actions && <div className={classes.actions}>{actions}</div>}
    </div>
  );
}
