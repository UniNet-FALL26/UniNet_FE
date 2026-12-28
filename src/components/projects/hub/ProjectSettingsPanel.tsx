import type { ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { HubProject } from '@/types/project-hub';
import { HubAction, HubIcon, hubColors as c, type HubIconName } from './ProjectHubUI';
import { ProjectChatSettings } from '@/components/messaging/ProjectChatSettings';
import { ProjectGitRepositoryPanel } from '../github/ProjectGitRepositoryPanel';
const formatTimelineDate = (value: string) => value.slice(0, 10).split('-').reverse().join('/');

export function ProjectSettingsPanel({ project, onManage, readOnly = false }: { readOnly?: boolean; project: HubProject; onManage: (action: 'complete' | 'delete' | 'leave') => void }) {
  const canComplete = !readOnly && project.isOwner && project.status !== 2 && project.status !== 3;
  return <View role="tabpanel" aria-label="Cài đặt dự án" style={styles.settings}>
    {project.isOwner && <ProjectTimelineSettings project={project} />}
    {!readOnly && <ProjectGitRepositoryPanel project={project} />}
    {!readOnly && <ProjectChatSettings project={project} />}
    <SettingsSection title="Quản lý dự án" subtitle="Các thao tác quản lý dự án." icon="layers">
      <View style={styles.management}>
        {canComplete && <View style={[styles.managementItem, styles.completion]}>
          <View style={[styles.actionIcon, { backgroundColor: '#E5EDFF' }]}><HubIcon name="flag" size={20} /></View>
          <View style={styles.actionCopy}><Text style={[styles.actionTitle, { color: c.primary }]}>Hoàn thành dự án</Text><Text style={styles.subtitle}>Đánh dấu dự án đã hoàn thành.</Text></View>
          <HubAction compact title="Hoàn thành" onPress={() => onManage('complete')} style={styles.smallAction} />
        </View>}
        {(!readOnly || (project.isOwner && project.status === 3)) && <View style={[styles.managementItem, styles.deletion]}>
          <View style={[styles.actionIcon, { backgroundColor: '#FFE6EB' }]}><HubIcon name={project.isOwner ? 'trash' : 'back'} size={20} color={c.error} /></View>
          <View style={styles.actionCopy}><Text style={[styles.actionTitle, { color: c.error }]}>{project.isOwner ? 'Xóa dự án' : 'Rời dự án'}</Text><Text style={styles.subtitle}>{project.isOwner ? 'Xóa vĩnh viễn dự án này.' : 'Kết thúc tham gia dự án này.'}</Text></View>
          <HubAction compact title={project.isOwner ? 'Xóa dự án' : 'Rời dự án'} variant="danger" onPress={() => onManage(project.isOwner ? 'delete' : 'leave')} style={styles.smallAction} />
        </View>}
        {readOnly && project.status !== 3 && <Text style={styles.subtitle}>Dự án đang thẩm định. Tạm khóa chỉnh sửa.</Text>}
      </View>
    </SettingsSection>
  </View>;
}

function SettingsSection({ title, subtitle, icon, children }: { title: string; subtitle: string; icon: HubIconName; children: ReactNode }) {
  return <View role="region" accessibilityLabel={title} style={styles.section}>
    <View style={styles.sectionHead}><View style={styles.sectionIcon}><HubIcon name={icon} size={19} /></View><View style={{ flex: 1, gap: 4 }}>
      <Text accessibilityRole="header" aria-level={2} style={styles.sectionTitle}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text>
    </View></View>
    {children}
  </View>;
}

function ProjectTimelineSettings({ project }: { project: HubProject }) {
  const { width } = useWindowDimensions();
  return <SettingsSection title="Thời gian dự án" subtitle="Ngày bắt đầu và kết thúc được hệ thống ghi nhận tự động, không thể chỉnh sửa." icon="calendar">
    <View style={[styles.dateFields, width < 1200 && styles.stacked]}>
      <View style={styles.dateField}><Text style={styles.subtitle}>Ngày bắt đầu</Text><Text style={styles.actionTitle}>{project.details?.startDate ? formatTimelineDate(project.details.startDate.slice(0, 10)) : 'Chưa có thông tin'}</Text></View>
      <View style={styles.dateField}><Text style={styles.subtitle}>Ngày kết thúc</Text><Text style={styles.actionTitle}>{project.details?.actualEndDate ? formatTimelineDate(project.details.actualEndDate.slice(0, 10)) : project.status === 2 ? 'Chưa có thông tin' : 'Chưa hoàn thành'}</Text></View>
    </View>
  </SettingsSection>;
}

const styles = StyleSheet.create({
  settings: { gap: 16 },
  section: { backgroundColor: c.surface, borderWidth: 1, borderColor: '#E7ECF7', borderRadius: 12, padding: 18, gap: 16, boxShadow: '0 2px 8px rgba(33, 62, 115, 0.03)' },
  sectionHead: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  sectionIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: c.blueWash, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: c.ink }, subtitle: { fontSize: 11, lineHeight: 17, color: c.textSecondary },
  dateFields: { flexDirection: 'row', gap: 18 }, stacked: { flexDirection: 'column', gap: 14 },
  dateField: { flex: 1, minWidth: 0, gap: 6 }, pressed: { backgroundColor: c.blueWash },
  management: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  managementItem: { flex: 1, flexBasis: 300, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, padding: 12, borderRadius: 9 },
  completion: { backgroundColor: '#F1F5FF' }, deletion: { backgroundColor: '#FFF3F5' },
  actionIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  actionCopy: { flex: 1, minWidth: 135, gap: 3 }, actionTitle: { fontSize: 12, fontWeight: '600' },
  smallAction: { minHeight: 30, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
});
