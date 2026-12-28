import type { QueueTicket } from '@dental/api-client';
import { Button } from '@mantine/core';
import { IconLogout } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useDoctors } from '@/features/appointments/appointments.api.ts';
import { useAuthStore } from '@/stores/auth-store.ts';
import { useBranches, useQueueToday } from '../queue.api';
import classes from './QueueDisplayBoard.module.css';

function hhmmss(d: Date): string {
  return d.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
}

/** FX-158: shu muddatdan eski ma'lumot TV'da «eskirgan» deb belgilanadi (poll 10 s). */
const STALE_AFTER_MS = 30_000;

/** Jonli soat — setInterval(1000), unmount'da clearInterval (cleanup). */
function useClock(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function QueueDisplayBoard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { activeBranchId, hasPermission } = useAuthStore();

  const branches = useBranches();
  const queue = useQueueToday(activeBranchId);
  const doctors = useDoctors(undefined, { enabled: hasPermission('appointment.view') });
  const now = useClock();
  const clock = hhmmss(now);
  // FX-158: xato yoki uzoq vaqt yangilanmagan ma'lumot — eskirgan raqamlarni jonli ko'rsatmaymiz.
  const stale =
    queue.isError ||
    (queue.dataUpdatedAt > 0 && now.getTime() - queue.dataUpdatedAt > STALE_AFTER_MS);

  // PII: TV ekranida bemor ismi/xizmati CHIQMAYDI — faqat navbat raqami.
  const tickets = queue.data ?? [];

  const inProgress = useMemo(
    () =>
      tickets
        .filter((tk: QueueTicket) => tk.status === 'in_progress')
        .sort(
          (a: QueueTicket, b: QueueTicket) =>
            (b.calledAt ?? '').localeCompare(a.calledAt ?? '') || a.queueNumber - b.queueNumber,
        ),
    [tickets],
  );
  const nextWaiting = useMemo(
    () => tickets.filter((tk: QueueTicket) => tk.status === 'waiting').slice(0, 2),
    [tickets],
  );
  const [called, ...others] = inProgress;
  const doctorName = doctors.data?.find((d) => d.id === called?.doctorId)?.name;
  const branchName = branches.data?.find((b) => b.id === activeBranchId)?.name ?? '';

  return (
    <div className={classes.root}>
      <main className={classes.main}>
        {stale && (
          <div role="alert" className={classes.staleBanner}>
            {t('queueBoard.stale_banner')}
          </div>
        )}
        <div className={`${classes.called} ${stale ? classes.stale : ''}`} aria-live="polite">
          {called ? (
            <>
              <span>{t('queueBoard.tv_called')}</span>
              <span className={`${classes.cabinetNumber} ${classes.lead}`}>
                {called.queueNumber}
              </span>
              {doctorName && (
                <>
                  <strong className={classes.doctor}>{doctorName}</strong>
                  <span>{t('queueBoard.tv_enter')}</span>
                </>
              )}
            </>
          ) : (
            <>
              <strong className={classes.doctor}>{t('queueBoard.tv_welcome')}</strong>
              <span>{t('queueBoard.tv_number_here')}</span>
            </>
          )}
        </div>
        {others.length > 0 && (
          <div className={`${classes.others} ${stale ? classes.stale : ''}`}>
            {others.map((tk: QueueTicket) => (
              <span key={tk.id} className={classes.cabinetNumber}>
                {tk.queueNumber}
              </span>
            ))}
          </div>
        )}
      </main>

      <aside className={classes.side}>
        <div>
          <div className={classes.clock}>{clock}</div>
          <div>{branchName}</div>
        </div>
        <section className={`${classes.next} ${stale ? classes.stale : ''}`}>
          {nextWaiting.length > 0 && (
            <h2 className={classes.nextTitle}>{t('queue.next_queues')}</h2>
          )}
          {nextWaiting.map((tk: QueueTicket) => (
            <b key={tk.id} className={classes.nextNumber}>
              {tk.queueNumber}
            </b>
          ))}
        </section>
        <Button
          variant="subtle"
          className={classes.exitButton}
          leftSection={<IconLogout size={18} />}
          onClick={() => navigate('/queue')}
        >
          {t('queue.exit')}
        </Button>
      </aside>
    </div>
  );
}
