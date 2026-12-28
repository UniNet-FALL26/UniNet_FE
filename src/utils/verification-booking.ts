import type { MeetingSlots, VerificationDetail } from '@/types/project-verification';
import { hasPaymentReview, hasServicePayment, hasPendingFullyFunded, isPartialPayment } from './verification-dossier';

export function canChooseMeeting(detail: VerificationDetail, now = Date.now()) {
  const v = detail.verification;
  const scheduleOpen = !v.scheduledStartAt || Date.parse(v.scheduledStartAt) > now || v.bookingStatus === 3 ||
    (v.bookingStatus === 1 && !!v.reservedUntil && Date.parse(v.reservedUntil) <= now);
  return v.status === 0 && !detail.finalResult?.finalizedAt && [0, 1, 3].includes(v.bookingStatus) && !detail.meetingStartAt && !detail.meetingEndAt &&
    scheduleOpen && detail.assignments.length === 0 &&
    !hasPaymentReview(detail) && !hasServicePayment(detail) && !hasPendingFullyFunded(detail) && !(detail.payments.some(isPartialPayment) && (v.bookingStatus === 1 ? holdSeconds(detail, now) > 0 : v.bookingStatus !== 3));
}
export function holdSeconds(detail: VerificationDetail, now: number) {
  const v = detail.verification;
  return v.bookingStatus === 1 && v.reservedUntil ? Math.max(0, Math.ceil((Date.parse(v.reservedUntil) - now) / 1000)) : 0;
}
export function slotDate(value: string, zone: string) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value));
}
export function slotTime(value: string, zone: string) {
  return new Intl.DateTimeFormat('vi-VN', { timeZone: zone, hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

// The meeting-slots API accepts at most 31 days per request.
export async function loadMeetingCalendar(fetchRange: (from: string, to: string, signal: AbortSignal) => Promise<MeetingSlots>, from: Date, to: Date, signal: AbortSignal): Promise<MeetingSlots> {
  const slots = new Map<string, MeetingSlots['slots'][number]>();
  let timeZoneId = '';
  const maxRange = 31 * 86400000;
  for (let start = from.getTime(); start < to.getTime(); start += maxRange) {
    if (signal.aborted) { const error = new Error('Calendar request aborted'); error.name = 'AbortError'; throw error; }
    const end = Math.min(start + maxRange, to.getTime());
    const result = await fetchRange(new Date(start).toISOString(), new Date(end).toISOString(), signal);
    timeZoneId = result.timeZoneId;
    for (const slot of result.slots) slots.set(slot.startAt + '|' + slot.endAt, slot);
  }
  return { timeZoneId, slots: [...slots.values()].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)) };
}

export function availableMeetingSlots(slots: MeetingSlots['slots'], now: number) {
  return slots.filter(slot => slot.remainingCapacity > 0 && Date.parse(slot.startAt) > now);
}
