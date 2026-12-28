/** UI-R1 «Bugun» sof mantiq — hook YO'Q (testlanadi). */

/** Kutish daqiqalari (kelajak/yaroqsiz sana → undefined). */
export function waitMinutes(createdAt: string | undefined, now: number): number | undefined {
  if (!createdAt) return undefined;
  const ms = now - new Date(createdAt).getTime();
  if (!Number.isFinite(ms) || ms < 0) return undefined;
  return Math.floor(ms / 60000);
}
