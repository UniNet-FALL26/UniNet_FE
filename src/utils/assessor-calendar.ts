import type { AvailabilitySlot } from '@/services/assessor.service';

export const AVAILABILITY_TIME_ZONE = 'Asia/Ho_Chi_Minh';
const vietnamOffset = 7 * 60 * 60 * 1000;

export function vietnamDateTime(value: Date | string): string {
  return new Date(new Date(value).getTime() + vietnamOffset).toISOString().replace(/Z$/, '+07:00');
}

export function vietnamCalendarDay(value: Date | string): Date {
  const [year, month, day] = vietnamDateTime(value).slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function vietnamDayStart(day: Date): Date {
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return new Date(day.getFullYear() + '-' + month + '-' + date + 'T00:00:00+07:00');
}

// The availability API accepts at most 31 days; a calendar grid spans 42.
export async function loadCalendarAvailability(
  fetchRange: (from: string, to: string, signal?: AbortSignal) => Promise<AvailabilitySlot[]>,
  from: Date, to: Date, signal: AbortSignal,
): Promise<AvailabilitySlot[]> {
  const slots = new Map<string, AvailabilitySlot>();
  const maxRange = 31 * 86400000;
  for (let start = from.getTime(); start < to.getTime(); start += maxRange) {
    if (signal.aborted) { const error = new Error('Calendar request aborted'); error.name = 'AbortError'; throw error; }
    const end = Math.min(start + maxRange, to.getTime());
    const rows = await fetchRange(new Date(start).toISOString(), new Date(end).toISOString(), signal);
    // An interval crossing a range boundary appears in both responses.
    for (const row of rows) slots.set(row.id, row);
  }
  return [...slots.values()].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
}

export function calendarDays(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), 1 - offset + index));
}

export function sameCalendarDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function slotsOnDay(rows: AvailabilitySlot[], day: Date): AvailabilitySlot[] {
  const from = vietnamDayStart(day).getTime();
  const to = from + 86400000;
  return rows.filter(row => Date.parse(row.startAt) < to && Date.parse(row.endAt) > from)
    .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
}
