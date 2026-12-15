import { router } from 'expo-router';
import { useScheduleClock } from '@/hooks/useScheduleClock';
import type { Verification, VerificationMeetingReminder } from '@/types/project-verification';
import { VERIFICATION_TIME_ZONE } from '@/utils/verification-date';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { HubProject } from '@/types/project-hub';
import { ProjectCard } from './ProjectCard';
import { HubIcon, hubColors as c } from './ProjectHubUI';

export function ProjectListCard({ project, width, reminders }: { project: HubProject; reminders?: Verification[]; width: number | `${number}%` }) {
  const members = new Set([project.creator.id, ...project.members.filter(member => member.status === 0).map(member => member.userId)]).size;
  const updated = new Date(project.updatedAt).getTime() > new Date(project.createdAt).getTime();
  const timestamp = new Date(updated ? project.updatedAt : project.createdAt);
  const date = Number.isNaN(timestamp.getTime()) ? 'Chưa cập nhật' : timestamp.toLocaleDateString('vi-VN');
  const open = () => { router.push({ pathname: '/group/[id]', params: { id: project.id } }); };
  return <ProjectCard title={project.title} description={project.description} coverUrl={project.logoUrl} technologies={project.technologies} width={width} onOpen={open}
    independentFooter={!!reminders?.length} footer={<><View style={styles.footer}><View style={styles.meta}><HubIcon name="people" size={15} color={c.ink} /><Text style={styles.metaText}>{members} thành viên</Text></View><View style={styles.meta}><HubIcon name="calendar" size={15} color={c.ink} /><Text numberOfLines={1} style={styles.metaText}>{updated ? 'Cập nhật' : 'Tạo'}: {date}</Text></View></View>{reminders?.map(item => item.meetingReminder && <MeetingReminder key={item.id} id={item.id} reminder={item.meetingReminder} />)}</>}
  />;
}

const reminderTime = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VERIFICATION_TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false,
});
const reminderDay = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VERIFICATION_TIME_ZONE, day: '2-digit', month: '2-digit',
});

function MeetingReminder({ id, reminder }: { id: string; reminder: VerificationMeetingReminder }) {
  const start = Date.parse(reminder.startAt);
  const remind = Date.parse(reminder.remindAt);
  const end = Date.parse(reminder.endAt);
  const now = useScheduleClock(start, remind, end);
  if (![start, remind, end].every(Number.isFinite) || end <= start || now >= end) return null;
  const time = reminderTime.format(start);
  const label = now >= start ? 'Đã đến giờ thẩm định' : now >= remind
    ? `Sắp đến giờ thẩm định · ${time}`
    : `Có lịch thẩm định vào ${time}, ${reminderDay.format(start)}`;
  return <Pressable accessibilityRole="link" style={styles.reminder} onPress={event => {
    event.stopPropagation();
    router.push({ pathname: '/group/verification-dossier/[id]', params: { id } });
  }}><HubIcon name="calendar" size={14} color={c.primary} /><Text style={styles.reminderText}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  reminder: { flexDirection: 'row', gap: 6, alignItems: 'center', padding: 7, borderRadius: 6, backgroundColor: c.blueWash },
  reminderText: { color: c.primary, fontSize: 11, flexShrink: 1 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 }, metaText: { color: c.ink, fontSize: 11, lineHeight: 18 },
});
