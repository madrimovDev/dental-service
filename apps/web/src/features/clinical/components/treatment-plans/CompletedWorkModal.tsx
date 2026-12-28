import type { TreatmentPlanWithStages } from '@dental/api-client';
import { ModalSheet } from '@dental/ui';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useServiceCatalog } from '../../clinical.api';
import { activeWorkPlan } from '../../clinical.mappers';
import { CompletedWorkFields } from '../visit-notes/CompletedWorkForm';

type Props = {
  patientId: string;
  doctorId: string;
  plans: TreatmentPlanWithStages[] | undefined;
  onClose: () => void;
};

export function CompletedWorkModal({ patientId, doctorId, plans, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { activeBranchId } = useAuthStore();
  const services = useServiceCatalog();
  const plan = activeWorkPlan(plans, doctorId);
  const serviceOptions = (services.data ?? [])
    .filter((s) => s.isActive)
    .map((s) => ({
      value: s.id,
      label: `${s.code} — ${i18n.language === 'ru' ? (s.nameRu ?? s.nameUz) : s.nameUz}`,
    }));

  return (
    <ModalSheet opened onClose={onClose} title={t('visitNote.completedWork.title')}>
      <CompletedWorkFields
        patientId={patientId}
        target={plan ? { planId: plan.id } : {}}
        serviceOptions={serviceOptions}
        branchId={activeBranchId}
        hint={
          plan
            ? t('treatment_plan.completed_to_plan', { title: plan.title })
            : t('treatment_plan.completed_no_plan')
        }
        onClose={onClose}
      />
    </ModalSheet>
  );
}
