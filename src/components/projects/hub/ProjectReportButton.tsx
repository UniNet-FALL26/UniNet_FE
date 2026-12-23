import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError } from '@/services/api';
import { projectHubService } from '@/services/project-hub.service';
import { useAuthStore } from '@/store/auth.store';
import { toast } from '@/store/toast.store';
import { useScheduleClock } from '@/hooks/useScheduleClock';
import type { HubProject } from '@/types/project-hub';
import { canReportProject, PROJECT_REPORT_REASONS, projectReportReason } from '@/utils/project-report';
import { HubAction, HubIcon, HubModal, HubPagePresentation, hubColors as c, ui } from './ProjectHubUI';

const errors: Record<string, string> = {
  INVALID_REPORT_REASON: 'Vui lòng nhập lý do báo cáo từ 1 đến 2.000 ký tự.',
  FORBIDDEN: 'Bạn không có quyền báo cáo dự án.',
  PROJECT_NOT_FOUND: 'Không tìm thấy dự án.',
  CANNOT_REPORT_OWN_PROJECT: 'Bạn không thể báo cáo dự án của mình.',
  PROJECT_NOT_REPORTABLE: 'Chỉ có thể báo cáo dự án đang tuyển thành viên và chưa từng đạt thẩm định.',
  PROJECT_ALREADY_REPORTED: 'Bạn đã gửi báo cáo cho dự án này và báo cáo đang được xử lý.',
};
function errorMessage(cause: unknown) {
  if (cause instanceof ApiError) {
    if (cause.code && errors[cause.code]) return errors[cause.code];
    if (cause.status === 403) return errors.FORBIDDEN;
    if (cause.status === 404 || cause.status === 405) return 'Chức năng báo cáo dự án chưa khả dụng hoặc dự án không còn tồn tại. Vui lòng thử lại sau.';
    if (cause.status === 400) return errors.INVALID_REPORT_REASON;
  }
  return cause instanceof Error ? cause.message : 'Không thể gửi báo cáo. Vui lòng thử lại.';
}

export function ProjectReportButton({ project }: { project: HubProject }) {
  const { account } = useAuthStore();
  const now = useScheduleClock(project.recruitment?.deadline ? Date.parse(project.recruitment.deadline) : NaN);
  const [open, setOpen] = useState(false);
  const eligible = canReportProject(project, account?.role, now);
  return <>
    {eligible && <Pressable accessibilityRole="button" accessibilityLabel={`Báo cáo dự án ${project.title}`} onPress={() => setOpen(true)} style={({ pressed }) => [s.trigger, pressed && { opacity: 0.65 }]}>
      <HubIcon name="flag" color="#B45309" size={19} />
    </Pressable>}
    {open && <ProjectReportModal project={project} onClose={() => setOpen(false)} eligible={() => canReportProject(project, account?.role)} />}
  </>;
}

function ProjectReportModal({ project, onClose, eligible }: { project: HubProject; onClose: () => void; eligible: () => boolean }) {
  const [selected, setSelected] = useState(''), [other, setOther] = useState(''), [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const lock = useRef(false);
  const reason = projectReportReason(selected, other);
  const valid = reason.length > 0 && reason.length <= 2000;
  const close = () => { if (!lock.current) onClose(); };
  async function submit() {
    if (lock.current || !valid) return;
    if (!eligible()) { setError(errors.PROJECT_NOT_REPORTABLE); return; }
    lock.current = true; setBusy(true); setError(''); setExpanded(false);
    try {
      await projectHubService.report(project.id, reason);
      onClose(); toast.success('Báo cáo dự án đã được gửi.');
    } catch (cause) {
      const message = errorMessage(cause);
      setError(message); toast.error(message);
    } finally { lock.current = false; setBusy(false); }
  }
  return <HubPagePresentation.Provider value={false}><HubModal title="Báo cáo dự án" icon="flag" maxWidth={520} wide={false} onClose={close}
    footer={<><HubAction title="Hủy" disabled={busy} onPress={close} /><HubAction title="Gửi báo cáo" variant="primary" busy={busy} disabled={!valid} onPress={() => void submit()} /></>}>
    <View style={s.project}><Text style={s.caption}>Dự án được báo cáo</Text><Text style={s.projectTitle}>{project.title}</Text></View>
    <Text style={ui.muted}>Chọn lý do phù hợp để đội ngũ kiểm duyệt xem xét. Báo cáo không tự động ẩn dự án.</Text>
    <View style={{ gap: 8 }}>
      <Text style={ui.label}>Lý do báo cáo *</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Chọn lý do báo cáo" accessibilityState={{ expanded, disabled: busy }} disabled={busy} onPress={() => setExpanded(v => !v)} style={s.dropdown}>
        <Text style={[s.optionText, { color: selected ? c.ink : c.textSecondary }]}>{selected || 'Chọn lý do'}</Text><HubIcon name="chevron" size={19} />
      </Pressable>
      {expanded && <View style={s.options}>{PROJECT_REPORT_REASONS.map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: selected === option }} onPress={() => { setSelected(option); setExpanded(false); setError(''); }} style={[s.option, selected === option && { backgroundColor: c.blueWash }]}>
        <Text style={s.optionText}>{option}</Text>{selected === option && <HubIcon name="check" size={16} />}
      </Pressable>)}</View>}
    </View>
    {selected === 'Khác' && <View style={{ gap: 5 }}><Text style={ui.label}>Lý do cụ thể *</Text><TextInput accessibilityLabel="Lý do cụ thể" multiline editable={!busy} maxLength={2000} value={other} onChangeText={value => { setOther(value); setError(''); }} placeholder="Mô tả nội dung vi phạm mà bạn phát hiện..." placeholderTextColor={c.textSecondary} style={[ui.input, { minHeight: 110, textAlignVertical: 'top' }]} /><Text style={[ui.muted, { textAlign: 'right' }]}>{other.length}/2.000</Text></View>}
    {!!error && <Text accessibilityRole="alert" style={ui.error}>{error}</Text>}
  </HubModal></HubPagePresentation.Provider>;
}
const s = StyleSheet.create({
  trigger: { width: 40, height: 40, borderWidth: 1, borderColor: '#F5D8AC', borderRadius: 10, backgroundColor: '#FFFBEB', alignItems: 'center', justifyContent: 'center' },
  project: { backgroundColor: '#F2F6FF', padding: 14, borderRadius: 10, gap: 5 },
  caption: { color: c.textSecondary, fontSize: 12 }, projectTitle: { color: c.ink, fontSize: 15, fontWeight: '700' },
  dropdown: { minHeight: 48, padding: 12, gap: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#CCD6E8', backgroundColor: '#FFFFFF', borderRadius: 9 },
  options: { borderWidth: 1, borderColor: c.line, borderRadius: 9, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line, backgroundColor: '#FFFFFF' },
  optionText: { flex: 1, color: c.ink, fontSize: 13, lineHeight: 20 },
});