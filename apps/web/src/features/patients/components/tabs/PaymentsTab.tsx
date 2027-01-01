import { Button, Mono, StateView } from '@dental/ui';
import { Group, Pagination } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { SectionCard, SectionTable } from '@/components/SectionTable';
import { formatCurrency, formatNumber } from '@/lib/format';
import { useAuthStore } from '@/stores/auth-store.ts';
import {
  PATIENT_PAYMENTS_PAGE_SIZE,
  usePatientBalance,
  usePatientPayments,
  usePatientPlanTitles,
} from '../../patients.api';
import { formatVisitDay } from '../../patients.mappers';
import classes from './PaymentsTab.module.css';

export function PaymentsTab({ patientId }: { patientId: string }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { hasPermission } = useAuthStore();
  const [page, setPage] = useState(1);
  const query = usePatientPayments(patientId, page);
  const balanceQuery = usePatientBalance(patientId);
  const plansQuery = usePatientPlanTitles(patientId);
  const planTitles = new Map((plansQuery.data ?? []).map((p) => [p.id, p.title]));

  const rows = query.data?.data ?? [];
  const meta = query.data?.meta;
  const planDebt = balanceQuery.data?.planDebt ?? 0;
  const nonPlan = balanceQuery.data?.nonPlanBalance ?? 0;
  const balances = [
    { id: 'finance-plan-debt', label: 'plan_debt', value: Math.max(planDebt, 0), debt: true },
    { id: 'finance-non-plan', label: 'non_plan', value: Math.max(nonPlan, 0), debt: true },
    {
      id: 'finance-prepaid',
      label: 'prepaid',
      value: Math.max(-planDebt, 0) + Math.max(-nonPlan, 0),
      debt: false,
    },
  ];

  return (
    <SectionCard
      title={t('patientCard.section.payments')}
      actions={
        hasPermission('cashier.create_transaction') && (
          <Button variant="primary" onClick={() => navigate(`/cashier?patientId=${patientId}`)}>
            {t('patients.finance.take')}
          </Button>
        )
      }
    >
      {balanceQuery.isError && (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => balanceQuery.refetch()}
        />
      )}
      {balanceQuery.data && (
        <dl className={classes.balances}>
          {balances.map((b) => (
            <div key={b.id} data-testid={b.id}>
              <dt>{t(`patients.finance.${b.label}`)}</dt>
              <dd data-debt={(b.debt && b.value > 0) || undefined}>{formatCurrency(b.value, t)}</dd>
            </div>
          ))}
        </dl>
      )}

      {query.isError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => query.refetch()}
        />
      ) : query.isLoading ? (
        <StateView status="loading" skeleton="table" />
      ) : rows.length === 0 ? (
        <StateView status="empty" title={t('patientCard.empty')} />
      ) : (
        <SectionTable
          columns={[
            { label: t('common.date'), width: '130px' },
            { label: t('patients.finance.purpose'), width: 'minmax(0, 1fr)' },
            { label: t('patients.finance.method'), width: '130px' },
            { label: t('patients.finance.amount'), width: '130px', end: true },
          ]}
          rows={rows.map((tx) => ({
            key: tx.id,
            cells: [
              formatVisitDay(tx.createdAt, i18n.language, t),
              <div key="purpose">
                <div className={classes.purpose}>
                  {(tx.treatmentPlanId && planTitles.get(tx.treatmentPlanId)) ||
                    t('patients.finance.other_service')}
                </div>
                <div className={classes.note}>
                  {tx.receiptNumber && <Mono>{tx.receiptNumber}</Mono>}
                  <span className={tx.type === 'refund' ? classes.refund : undefined}>
                    {t(`cashier.type.${tx.type}`)}
                  </span>
                  <span>{t(`patients.finance.status.${tx.status}`)}</span>
                </div>
              </div>,
              t(`cashier.method.${tx.paymentMethod}`),
              <span key="amount" className={classes.amount}>
                {tx.type === 'refund' ? '−' : ''}
                {formatNumber(Number(tx.paidAmount))}
              </span>,
            ],
          }))}
        />
      )}

      {meta && meta.total > (meta.pageSize || PATIENT_PAYMENTS_PAGE_SIZE) && (
        <Group justify="center">
          <Pagination
            total={Math.ceil(meta.total / (meta.pageSize || PATIENT_PAYMENTS_PAGE_SIZE))}
            value={page}
            onChange={setPage}
          />
        </Group>
      )}
    </SectionCard>
  );
}
