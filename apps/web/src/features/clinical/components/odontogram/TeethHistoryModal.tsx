import { ModalSheet, Select, StateView, StatusPill } from '@dental/ui';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/format.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useTreatmentPlans } from '../../clinical.api';
import { stageStatusToTone, toothStageRows } from '../../clinical.mappers';
import type { ToothStageRow } from '../../clinical.types';
import classes from './TeethHistoryModal.module.css';

type Props = { patientId: string; onClose: () => void };

const ALL = 'all';

export function TeethHistoryModal({ patientId, onClose }: Props) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useAuthStore();
  const showPrice = hasPermission('medical_record.edit');
  const plansQuery = useTreatmentPlans(patientId);
  const plans = plansQuery.data;
  const [tooth, setTooth] = useState(ALL);

  const teeth = useMemo(
    () =>
      [
        ...new Set((plans ?? []).flatMap((p) => p.stages.flatMap((s) => s.toothNumbers ?? []))),
      ].sort((a, b) => a - b),
    [plans],
  );
  const rows = useMemo(() => {
    const byStage = new Map<string, ToothStageRow & { teeth: number[] }>();
    for (const n of tooth === ALL ? teeth : [Number(tooth)]) {
      for (const row of toothStageRows(plans, n)) {
        const seen = byStage.get(row.stageId);
        if (seen) seen.teeth.push(n);
        else byStage.set(row.stageId, { ...row, teeth: [n] });
      }
    }
    return [...byStage.values()].sort((a, b) => b.date.localeCompare(a.date));
  }, [plans, teeth, tooth]);

  const total = (list: ToothStageRow[]) =>
    formatCurrency(
      list.reduce((sum, r) => sum + Number(r.cost), 0),
      t,
    );
  const done = rows.filter((r) => r.status === 'completed');
  const planned = rows.filter(
    (r) =>
      (r.status === 'pending' || r.status === 'in_progress') &&
      r.planStatus !== 'cancelled' &&
      r.planStatus !== 'completed',
  );
  const locale = i18n.language === 'ru' ? 'ru-RU' : 'uz-UZ';

  return (
    <ModalSheet
      opened
      onClose={onClose}
      title={
        tooth === ALL
          ? t('odontogram.teeth_history_title')
          : t('odontogram.tooth_history', { n: tooth })
      }
    >
      <Select
        label={t('odontogram.tooth')}
        value={tooth}
        onChange={(v) => setTooth(v ?? ALL)}
        data={[
          { value: ALL, label: t('odontogram.all_teeth') },
          ...teeth.map((n) => ({ value: String(n), label: String(n) })),
        ]}
      />
      {plansQuery.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => plansQuery.refetch()}
        />
      ) : plansQuery.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : rows.length === 0 ? (
        <p className={classes.empty}>{t('odontogram.teeth_history_empty')}</p>
      ) : (
        <ul className={classes.list}>
          {rows.map((r) => (
            <li key={r.stageId} className={classes.row}>
              <div className={classes.main}>
                <span className={classes.name}>
                  {t('odontogram.tooth_work', { n: r.teeth.join(', '), work: r.serviceName })}
                </span>
                <span className={classes.meta}>
                  {new Date(r.date).toLocaleDateString(locale)} · {r.planTitle}
                </span>
              </div>
              <StatusPill status={stageStatusToTone(r.status)}>
                {t(`treatment_plan.stage_status_${r.status}`)}
              </StatusPill>
              {showPrice && (
                <span className={classes.price}>{formatCurrency(Number(r.cost), t)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      {showPrice && rows.length > 0 && (
        <dl className={classes.totals}>
          <dt>{t('odontogram.total_done')}</dt>
          <dd>{total(done)}</dd>
          <dt>{t('odontogram.total_planned')}</dt>
          <dd>{total(planned)}</dd>
        </dl>
      )}
    </ModalSheet>
  );
}
