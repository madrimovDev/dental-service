import {
  ApiError,
  type ToothState,
  type TreatmentPlanStatus,
  type TreatmentStage,
  type UpdateTreatmentStageBody,
} from '@dental/api-client';
import { AlertBanner, Button, ModalSheet, Select } from '@dental/ui';
import { Radio, Stack } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/format.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useServicePrices, useUpdateStage } from '../../clinical.api';
import { isStageUnpriced, NO_RESULT, RESULT_STATES, stageActions } from '../../clinical.mappers';
import type { StageAction } from '../../clinical.types';
import { PriceInput } from '../PriceInput';
import { PriceLoadError } from '../PriceLoadError';

const ERROR_KEYS: Record<string, string> = {
  'stage.locked': 'treatment_plan.stage_locked',
  'stage.invalid_transition': 'treatment_plan.stage_blocked',
  'stage.price_required': 'apiErrors.stage.price_required',
};

type Props = {
  patientId: string;
  planStatus: TreatmentPlanStatus;
  stage: TreatmentStage;
  onClose: () => void;
};

export function StageModal({ patientId, planStatus, stage, onClose }: Props) {
  const { t } = useTranslation();
  const { activeBranchId } = useAuthStore();
  const update = useUpdateStage(patientId);
  const { prices, failed, retry } = useServicePrices(
    stage.serviceId ? [stage.serviceId] : [],
    activeBranchId,
  );
  const [action, setAction] = useState<StageAction | null>(null);
  const [cost, setCost] = useState<number | ''>('');
  const [result, setResult] = useState<ToothState | null>(stage.resultingToothState);

  const price = stage.serviceId ? prices.get(stage.serviceId) : null;
  const listed = typeof price === 'number';
  const unpriced = stage.serviceId != null && price !== 0 && isStageUnpriced(stage);
  const actions = stageActions(planStatus, stage).filter(
    (a) => a !== 'price' || price === null || unpriced,
  );
  const askPrice = action === 'price' || (action === 'done' && unpriced);
  const newCost = listed ? price : cost;
  const priceReady = price !== undefined && (stage.serviceId ? Number(newCost) > 0 : cost !== '');
  const teeth = stage.toothNumbers ?? [];
  const askResult = action === 'tooth' || (action === 'done' && teeth.length > 0);

  const bodies: Record<StageAction, UpdateTreatmentStageBody> = {
    accept: { acceptance: 'accepted' },
    start: { status: 'in_progress' },
    done: {
      status: 'completed',
      ...(askResult ? { resultingToothState: result } : {}),
      ...(unpriced ? { cost: Number(newCost) } : {}),
    },
    price: { cost: Number(newCost) },
    tooth: { resultingToothState: result },
    reject: { acceptance: 'rejected' },
    remove: { status: 'skipped' },
  };

  const save = () => {
    if (!action) return;
    update.mutate(
      { id: stage.id, ...bodies[action] },
      {
        onSuccess: () => {
          notifications.show({
            color: 'teal',
            message: t(
              action === 'done' ? 'treatment_plan.stage_done' : 'treatment_plan.stage_saved',
            ),
          });
          onClose();
        },
        onError: (err) =>
          notifications.show({
            color: 'red',
            message: t((err instanceof ApiError && ERROR_KEYS[err.code]) || 'common.error'),
          }),
      },
    );
  };

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={
        teeth.length > 0
          ? t('odontogram.tooth_work', { n: teeth.join(', '), work: stage.serviceName })
          : stage.serviceName
      }
      actions={
        <>
          <Button variant="default" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            variant="primary"
            disabled={!action || (askPrice && !priceReady) || update.isPending}
            onClick={save}
          >
            {t('common.save')}
          </Button>
        </>
      }
    >
      <span>
        {t('treatment_plan.current_price')}: <b>{formatCurrency(Number(stage.cost), t)}</b>
      </span>
      {failed.length > 0 && <PriceLoadError onRetry={retry} />}
      {listed && (stage.status === 'pending' || askPrice) && (
        <span>{t('treatment_plan.price_listed')}</span>
      )}
      {actions.includes('accept') && stage.status !== 'completed' && (
        <AlertBanner tier={2}>{t('treatment_plan.stage_not_agreed')}</AlertBanner>
      )}
      <Radio.Group
        label={t('treatment_plan.stage_question')}
        value={action}
        onChange={(v) => setAction(v as StageAction)}
      >
        <Stack gap={0} mt={4}>
          {actions.map((a) => (
            <Radio
              key={a}
              value={a}
              label={t(`treatment_plan.stage_action.${a}`)}
              styles={{
                body: { alignItems: 'center' },
                label: { display: 'flex', alignItems: 'center', minHeight: 44 },
              }}
            />
          ))}
        </Stack>
      </Radio.Group>
      {askPrice &&
        failed.length === 0 &&
        (listed ? (
          <span>
            {t('treatment_plan.new_price')}: <b>{formatCurrency(price, t)}</b>
          </span>
        ) : (
          <PriceInput
            label={t('treatment_plan.new_price')}
            description={t('treatment_plan.new_price_note')}
            value={cost}
            onChange={setCost}
          />
        ))}
      {askResult && (
        <Select
          label={t('treatment_plan.resulting_state')}
          value={result ?? NO_RESULT}
          onChange={(v) => setResult(!v || v === NO_RESULT ? null : (v as ToothState))}
          data={[
            { value: NO_RESULT, label: t('treatment_plan.resulting_state_none') },
            ...RESULT_STATES.map((s) => ({ value: s, label: t(`tooth_chart.states.${s}`) })),
          ]}
        />
      )}
      {(action === 'done' || action === 'remove') && (
        <span>{t(`treatment_plan.stage_note.${action}`)}</span>
      )}
    </ModalSheet>
  );
}
