// Interview timestamps are displayed and entered as Vietnam time (UTC+7) throughout admin.
export function feedbackOpensAt(scheduledAt: string | null): number | null {
  if (!scheduledAt) return null;
  const withOffset = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(scheduledAt);
  const time = Date.parse(withOffset ? scheduledAt : `${scheduledAt}+07:00`);
  return Number.isFinite(time) ? time : null;
}

export function canRecordFeedback(scheduledAt: string | null, now: number): boolean {
  const start = feedbackOpensAt(scheduledAt);
  return start !== null && now >= start;
}
