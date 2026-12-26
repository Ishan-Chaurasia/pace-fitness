/**
 * Local calendar date helpers (device timezone).
 * All weekly trail resets use Monday as the start of the week.
 */

export function toLocalDateIso(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMondayIso(date: Date = new Date()): string {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0 = Sun, 1 = Mon, ...
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return toLocalDateIso(copy);
}

export function addDaysIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateIso(dt);
}

/** Whole calendar days between two YYYY-MM-DD strings (b - a) */
export function calendarDaysBetween(earlierIso: string, laterIso: string): number {
  const [y1, m1, d1] = earlierIso.split('-').map(Number);
  const [y2, m2, d2] = laterIso.split('-').map(Number);
  const a = Date.UTC(y1, (m1 ?? 1) - 1, d1 ?? 1);
  const b = Date.UTC(y2, (m2 ?? 1) - 1, d2 ?? 1);
  return Math.round((b - a) / 86_400_000);
}

export function getLastNDatesIso(n: number, endDate: Date = new Date()): string[] {
  const endIso = toLocalDateIso(endDate);
  const list: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    list.push(addDaysIso(endIso, -i));
  }
  return list;
}

export function formatShortDay(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 1);
}

export function formatReadableDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function isDateInWeek(dateIso: string, weekStartIso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return false;
  const diff = calendarDaysBetween(weekStartIso, dateIso);
  return diff >= 0 && diff <= 6;
}
