import { VERIFICATION_TIME_ZONE } from './verification-date';

function formatTimestamp(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/i.test(value) || !Number.isFinite(Date.parse(value))) return null;
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: VERIFICATION_TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find(part => part.type === type)?.value;
  return `${get('hour')}:${get('minute')} ${get('day')}/${get('month')}/${get('year')}`;
}

export function versionTimestampLabel(updated?: string | null, captured?: string | null) {
  const update = formatTimestamp(updated);
  if (update) return `Cập nhật: ${update}`;
  const saved = formatTimestamp(captured);
  return saved ? `Ngày lưu phiên bản: ${saved}` : 'Chưa có thông tin thời gian';
}
