import { AlertBanner, StateView } from '@dental/ui';
import { Button, Group, Stack, Title } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAppointments, useDoctors } from '@/features/appointments/appointments.api.ts';
import { usePendingVisits } from '@/features/cashier/cashier.api.ts';
import { CheckInDialog } from '@/features/queue/components/CheckInDialog.tsx';
import {
  useCheckInCandidates,
  useCreateTicket,
  useQueueToday,
  useServices,
  useUpdateQueueStatus,
  warnIfAppointmentSyncFailed,
} from '@/features/queue/queue.api.ts';
import { formatCurrency, formatDayMonth } from '@/lib/format.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useTodayRange } from '../dashboard.api.ts';
import { usePatientNames } from '../reception.api.ts';
import { waitMinutes } from '../reception.logic.ts';
import classes from './ReceptionistDashboard.module.css';
import { TelegramRequests } from './widgets/TelegramRequests.tsx';

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    hour: '2-digit',
    minute: '2-digit',
  });

function Section({
  title,
  empty,
  rows,
  query,
}: {
  title: string;
  empty: string;
  rows: ReactNode[];
  query?: { isLoading: boolean; isLoadingError: boolean; refetch: () => unknown };
}) {
  const { t } = useTranslation();
  let body: ReactNode = rows.length === 0 ? <div className={classes.empty}>{empty}</div> : rows;
  if (query?.isLoading) body = <StateView status="loading" />;
  if (query?.isLoadingError) {
    body = (
      <StateView
        status="error"
        title={t('states.error_title')}
        retryLabel={t('states.retry')}
        onRetry={() => void query.refetch()}
      />
    );
  }
  return (
    <section className={classes.card} aria-label={title}>
      <h2 className={classes.title}>{title}</h2>
      {body}
    </section>
  );
}

export function ReceptionistDashboard() {
  const { t, i18n } = useTranslation();
  const { activeBranchId, hasPermission } = useAuthStore();
  const canAppointment = hasPermission('appointment.view');
  const canBook = hasPermission('appointment.create');
  const canQueue = hasPermission('queue.view');
  const canCheckIn = hasPermission('queue.create');
  const canCall = hasPermission('queue.manage');
  const canCashier = hasPermission('cashier.view');
  const [walkInOpen, setWalkInOpen] = useState(false);

  const range = useTodayRange();
  const appointments = useAppointments(
    { branchId: activeBranchId ?? undefined, ...range },
    { enabled: canAppointment, refetchInterval: 30_000 },
  );
  const queue = useQueueToday(canQueue ? activeBranchId : null);
  const candidates = useCheckInCandidates(activeBranchId, canCheckIn);
  const pendingVisits = usePendingVisits(activeBranchId);
  const doctors = useDoctors(undefined, { enabled: canAppointment });
  const services = useServices({ enabled: hasPermission('service.view') });
  const createTicket = useCreateTicket();
  const updateStatus = useUpdateQueueStatus();

  const appts = appointments.data ?? [];
  const tickets = queue.data ?? [];
  const toPay = pendingVisits.data ?? [];
  const waiting = tickets
    .filter((q) => q.status === 'waiting')
    .sort((a, b) => a.queueNumber - b.queueNumber);
  const inRoom = tickets.filter((q) => q.status === 'in_progress');
  const expected = [...(candidates.data ?? [])].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );
  const names = usePatientNames([...tickets, ...expected].map((x) => x.patientId));
  const now = Date.now();
  const done = appts.filter((a) => a.status === 'completed').length;

  const doctorName = (id: string | null | undefined) =>
    doctors.data?.find((d) => d.id === id)?.name;
  const patientName = (id: string | null | undefined) =>
    (id ? names.get(id) : undefined) ?? t('receptionToday.patient_unknown');
  const serviceName = (id: string | undefined) => {
    const service = services.data?.find((s) => s.id === id);
    return i18n.language === 'ru' ? (service?.nameRu ?? service?.nameUz) : service?.nameUz;
  };

  const waitingRows = waiting.map((q) => {
    const minutes = waitMinutes(q.createdAt, now);
    const busy = !!q.doctorId && inRoom.some((r) => r.doctorId === q.doctorId);
    const doctor = doctorName(q.doctorId);
    return (
      <div key={q.id} className={classes.row}>
        <div className={classes.text}>
          <span className={classes.name}>{patientName(q.patientId)}</span>
          <span className={classes.meta}>
            {[`№ ${q.queueNumber}`, doctor && busy ? t('receptionToday.busy', { doctor }) : doctor]
              .filter(Boolean)
              .join(', ')}
          </span>
        </div>
        {minutes !== undefined && (
          <span className={classes.note}>{t('receptionToday.wait_min', { n: minutes })}</span>
        )}
        {canCall && (
          <Button
            variant={busy ? 'default' : 'filled'}
            disabled={updateStatus.isPending}
            onClick={() => updateStatus.mutate({ id: q.id, status: 'in_progress' })}
          >
            {t('receptionToday.call')}
          </Button>
        )}
      </div>
    );
  });

  const expectedRows = expected.map((a) => {
    const meta = [
      [fmtTime(a.startTime), doctorName(a.doctorId)].filter(Boolean).join(', '),
      serviceName(a.serviceIds?.[0]),
    ]
      .filter(Boolean)
      .join('. ');
    return (
      <div key={a.id} className={classes.row}>
        <div className={classes.text}>
          <span className={classes.name}>{patientName(a.patientId)}</span>
          {canAppointment ? (
            <Link to="/appointments" className={classes.meta}>
              {meta}
            </Link>
          ) : (
            <span className={classes.meta}>{meta}</span>
          )}
        </div>
        <Button
          variant="default"
          disabled={createTicket.isPending}
          onClick={() =>
            activeBranchId &&
            createTicket.mutate(
              {
                branchId: activeBranchId,
                appointmentId: a.id,
                patientId: a.patientId,
                serviceId: a.serviceIds?.[0],
              },
              { onSuccess: warnIfAppointmentSyncFailed },
            )
          }
        >
          {t('receptionToday.arrived')}
        </Button>
      </div>
    );
  });

  const toPayRows = toPay.map((v) => (
    <div key={v.visitNoteId} className={classes.row}>
      <div className={classes.text}>
        <span className={classes.name}>{v.patientName}</span>
        <span className={classes.meta}>{v.services.map((s) => s.serviceName).join(', ')}</span>
      </div>
      <span className={classes.note}>{formatCurrency(Number(v.total), t)}</span>
      <Button component={Link} to="/cashier" variant="default">
        {t('receptionToday.take_payment')}
      </Button>
    </div>
  ));

  const inRoomRows = inRoom.map((q) => (
    <div key={q.id} className={classes.row}>
      <div className={classes.text}>
        <span className={classes.name}>{patientName(q.patientId)}</span>
        <span className={classes.meta}>
          {[`№ ${q.queueNumber}`, doctorName(q.doctorId)].filter(Boolean).join(', ')}
        </span>
      </div>
      {q.calledAt && (
        <span className={classes.meta}>
          {t('receptionToday.since', { time: fmtTime(q.calledAt) })}
        </span>
      )}
    </div>
  ));

  const bookButton = canBook && (
    <Button component={Link} to="/appointments/new" leftSection={<IconPlus size={16} />}>
      {t('receptionToday.book')}
    </Button>
  );
  const dayEmpty =
    appts.length === 0 &&
    tickets.length === 0 &&
    expected.length === 0 &&
    toPay.length === 0 &&
    (!canCheckIn || candidates.data !== undefined) &&
    (!canCashier || pendingVisits.data !== undefined);
  const polled = [appointments, queue, candidates, pendingVisits];
  const stale = polled.some((q) => q.isRefetchError);

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="center">
        <div>
          <Title order={2} size="h3">
            {t('receptionToday.today', {
              date: formatDayMonth(new Date(), i18n.language, { timeZone: 'Asia/Tashkent' }),
            })}
          </Title>
          {canAppointment && (
            <span className={classes.meta}>{t('receptionToday.done_count', { n: done })}</span>
          )}
        </div>
        <Group gap="xs">
          {canQueue && (
            <Button component={Link} to="/queue/board" variant="subtle">
              {t('receptionToday.open_tv')}
            </Button>
          )}
          {canCheckIn && activeBranchId && (
            <Button variant="default" onClick={() => setWalkInOpen(true)}>
              {t('receptionToday.walk_in')}
            </Button>
          )}
          {bookButton}
        </Group>
      </Group>

      {stale && (
        <AlertBanner
          tier={2}
          action={{
            label: t('states.retry'),
            onClick: () => {
              for (const q of polled) if (q.isRefetchError) void q.refetch();
            },
          }}
        >
          {t('receptionToday.stale')}
        </AlertBanner>
      )}

      {appointments.isLoading || queue.isLoading ? (
        <StateView status="loading" skeleton="cards" />
      ) : appointments.isLoadingError || queue.isLoadingError ? (
        <StateView
          status="error"
          title={t('states.error_title')}
          retryLabel={t('states.retry')}
          onRetry={() => {
            void appointments.refetch();
            void queue.refetch();
          }}
        />
      ) : dayEmpty ? (
        <>
          <StateView
            status="empty"
            title={t('receptionToday.empty_title')}
            description={t('receptionToday.empty_text')}
            action={bookButton || undefined}
          />
          <TelegramRequests />
        </>
      ) : (
        <div className={classes.columns}>
          <Stack gap="md">
            {canQueue && (
              <Section
                title={t('receptionToday.waiting')}
                empty={t('receptionToday.waiting_empty')}
                rows={waitingRows}
              />
            )}
            {canCheckIn && (
              <Section
                title={t('receptionToday.not_arrived')}
                empty={t('receptionToday.not_arrived_empty')}
                query={candidates}
                rows={expectedRows}
              />
            )}
          </Stack>
          <Stack gap="md">
            {canCashier && (
              <Section
                title={t('receptionToday.to_pay')}
                empty={t('receptionToday.to_pay_empty')}
                rows={toPayRows}
                query={pendingVisits}
              />
            )}
            {canQueue && (
              <Section
                title={t('receptionToday.in_room')}
                empty={t('receptionToday.in_room_empty')}
                rows={inRoomRows}
              />
            )}
            <TelegramRequests />
          </Stack>
        </div>
      )}

      {canCheckIn && activeBranchId && (
        <CheckInDialog
          mode="walk_in"
          opened={walkInOpen}
          onClose={() => setWalkInOpen(false)}
          branchId={activeBranchId}
        />
      )}
    </Stack>
  );
}
