import type { RecallDtoReason, RecallDtoStatus } from './recalls.types';

const TZ = 'Asia/Tashkent';

/**
 * Joriy sana klinika-local 'YYYY-MM-DD' (Asia/Tashkent).
 * ⚠️ `new Date().toISOString().slice(0,10)` ISHLATMA — u UTC sanani beradi
 * (00:00–05:00 Tashkent oralig'ida bir kun xato). Dashboard "bugun" so'rovi
 * + sidebar badge IKKALASI ham shu funksiyani ishlatishi shart (Qaror #22).
 */
export function localToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
}

/**
 * Recall muddati o'tganmi: `dueDate` < `today` (ikkalasi 'YYYY-MM-DD').
 * Leksikografik taqqoslash ISO sanalarda kalendar-tartibga teng.
 */
export function isOverdue(dueDate: string, today: string = localToday()): boolean {
  return dueDate < today;
}

/** Recall status → i18n kalit (`recall.status.*`). */
export function recallStatusLabelKey(status: RecallDtoStatus): string {
  return `recall.status.${status}`;
}

/** Recall sabab → i18n kalit (`recall.reason.*`). */
export function recallReasonLabelKey(reason: RecallDtoReason): string {
  return `recall.reason.${reason}`;
}

/** Backend yetkazib bergan SMS holatlari (workflow status ≠ SMS yetkazish holati). */
const SMS_STATUSES = ['sent', 'pending', 'failed', 'replied'] as const;

/**
 * SMS yetkazish holati → i18n kalit (`recall.sms_status.*`). Backend `smsStatus`
 * `string | null` qaytaradi; noma'lum yoki null → `none` (—).
 */
export function recallSmsStatusLabelKey(smsStatus: string | null): string {
  const known = (SMS_STATUSES as readonly string[]).includes(smsStatus ?? '');
  return `recall.sms_status.${known ? smsStatus : 'none'}`;
}

/** SMS holati → StatusPill toni (vizual semantika). */
export function recallSmsStatusTone(
  smsStatus: string | null,
): 'success' | 'info' | 'warning' | 'danger' | 'neutral' {
  switch (smsStatus) {
    case 'sent':
      return 'success';
    case 'replied':
      return 'info';
    case 'pending':
      return 'warning';
    case 'failed':
      return 'danger';
    default:
      return 'neutral';
  }
}

/** UTC ISO instant → Asia/Tashkent 'YYYY-MM-DD' (oxirgi bog'lanish sanasi). */
export function formatRecallDate(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));
}

export function daysFromToday(days: number, today: string = localToday()): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const CALL_LINE = /^\d{2}\.\d{2}\.\d{4}: (.+)$/;

export function appendCallResult(
  notes: string | null,
  result: string,
  today: string = localToday(),
): string {
  const line = `${today.split('-').reverse().join('.')}: ${result}`;
  return notes ? `${notes}\n${line}`.slice(-1000) : line;
}

export function lastCallResult(notes: string | null): string | null {
  return notes?.split('\n').at(-1)?.match(CALL_LINE)?.[1] ?? null;
}
