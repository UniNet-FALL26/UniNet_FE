import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { Button } from '@/components/ui/Button';
import { ProfileTextInput } from '@/components/profile/ProfileTextInput';
import { colors } from '@/constants/colors';
import { assessorCardSection, type AssessorProfileSection, type AssessorProfileSectionValues } from '@/constants/assessor-profile-sections';
import { assessorExpertiseError, assessorProfileService, type AssessorProfile } from '@/services/assessor-profile.service';
import { specializationService, type Specialization } from '@/services/specialization.service';
import { assessorStyles as shared } from './assessor-ui';

type Props = { section: AssessorProfileSection; summary?: boolean; profile: AssessorProfile; onSave: (values: AssessorProfileSectionValues, signal: AbortSignal, clear?: boolean) => Promise<void>; onClose: () => void };
const descriptions: Record<AssessorProfileSection, string> = {
  bio: 'Chia sẻ đôi nét về bản thân và định hướng của bạn.',
  contact: 'Thông tin để sinh viên và đối tác liên hệ với bạn.',
  work: 'Cập nhật công việc, kinh nghiệm và các lĩnh vực chuyên môn.',
  education: 'Bổ sung trình độ học vấn và trường đã theo học.',
  links: 'Kết nối LinkedIn, GitHub và portfolio của bạn.',
};
export function AssessorSectionEditor({ section, summary = false, profile, onSave, onClose }: Props) {
  const config = assessorCardSection(section, summary);
  const [draft, setDraft] = useState<AssessorProfileSectionValues>(() => Object.fromEntries(config.fields.map(([key]) => {
    if (key === 'expertise') return [key, ''];
    if (key === 'yearsOfExperience') return [key, String(profile.assessorJson?.yearsOfExperience ?? 0)];
    if (key === 'university' && profile.assessorJson === undefined) return [key, profile.universityName ?? ''];
    return [key, String((key in profile ? profile[key as keyof AssessorProfile] : profile.assessorJson?.[key as keyof NonNullable<AssessorProfile['assessorJson']>]) ?? '')];
  })));
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [confirmClear, setConfirmClear] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const editsExpertise = config.fields.some(([key]) => key === 'expertise');
  const [catalog, setCatalog] = useState<Specialization[] | null>(null);
  const [selected, setSelected] = useState<Specialization[] | null>(null);
  const [catalogError, setCatalogError] = useState(''), [selectionError, setSelectionError] = useState('');
  const [reload, setReload] = useState(0), [query, setQuery] = useState(''), [expanded, setExpanded] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  useEffect(() => {
    if (!editsExpertise) return;
    const controller = new AbortController();
    specializationService.getSpecializations(controller.signal).then(items => {
      if (!controller.signal.aborted) setCatalog(items.filter(item => item.isActive));
    }).catch(() => { if (!controller.signal.aborted) setCatalogError('Không tải được danh mục chuyên ngành.'); });
    assessorProfileService.getPublic(profile.id, controller.signal).then(detail => {
      if (detail.id !== profile.id || !Array.isArray(detail.specializations)) throw new Error('Invalid profile');
      if (!controller.signal.aborted) setSelected([...new Map(detail.specializations.map(item => [item.id, item])).values()]);
    }).catch(() => { if (!controller.signal.aborted) setSelectionError('Không tải được chuyên ngành hiện tại.'); });
    return () => controller.abort();
  }, [editsExpertise, profile.id, reload]);
  const ready = !editsExpertise || (!!catalog && !!selected && !needsReload);
  const unavailable = selected?.filter(item => !catalog?.some(option => option.id === item.id)) ?? [];
  const canSave = ready && (!editsExpertise || (unavailable.length === 0 && selected!.length <= 30));
  const optionLabel = (item: Specialization) => (catalog?.filter(option => option.name === item.name).length ?? 0) > 1 ? `${item.name} (${item.code})` : item.name;
  useEffect(() => () => pending.current?.abort(), []);
  const close = () => { if (!pending.current) onClose(); };
  const submit = async (clear = false) => {
    if (pending.current || !ready || (!clear && !canSave)) return;
    if (!clear && config.fields.some(([key]) => key === 'yearsOfExperience') && (!/^\d+$/.test(draft.yearsOfExperience) || Number(draft.yearsOfExperience) > 80)) { setError('Số năm kinh nghiệm phải là số nguyên từ 0 đến 80.'); return; }
    const values = clear ? Object.fromEntries(config.fields.map(([key]) => [key, key === 'yearsOfExperience' ? '0' : ''])) : { ...draft };
    if (editsExpertise && !clear) values.expertise = selected!.map(item => item.id).join(',');
    const controller = new AbortController(); pending.current = controller; setBusy(true); setError('');
    try { await onSave(values, controller.signal, clear); if (!controller.signal.aborted) onClose(); }
    catch (cause) { if (!controller.signal.aborted) {
      setError(assessorExpertiseError(cause));
      if (editsExpertise && ['SPECIALIZATION_CONFLICT', 'INVALID_EXPERTISE'].includes((cause as { code?: string })?.code ?? '')) setNeedsReload(true);
    } }
    finally { pending.current = null; if (!controller.signal.aborted) setBusy(false); }
  };
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      <View role="dialog" aria-modal accessibilityViewIsModal accessibilityLabel={`Chỉnh sửa ${config.title}`} style={s.dialog}>
        <View style={s.header}>
          <View style={[s.headerIcon, { backgroundColor: config.background }]}><SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={19} tintColor={config.color} /></View>
          <View style={s.headerCopy}><Text role="heading" style={s.title}>{config.title}</Text><Text style={s.subtitle}>{descriptions[section]}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Đóng chỉnh sửa" disabled={busy} onPress={close} hitSlop={6} style={s.close}><SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={19} tintColor={colors.textSecondary} /></Pressable>
        </View>
        <ScrollView style={s.scroll} contentContainerStyle={s.form} keyboardShouldPersistTaps="handled">
          {summary && section === 'bio' && <Text style={shared.muted}>Ngày tham gia UniNet được hệ thống ghi nhận và không thể chỉnh sửa.</Text>}
          {!!error && <Text accessibilityRole="alert" style={shared.error}>{error}</Text>}
          {config.fields.map(([key, label, limit], index) => key === 'expertise' ? <View key={key} style={s.field}>
            <Text style={s.title}>Chuyên ngành</Text>
            <Text style={shared.muted}>Chuyên ngành bạn chọn được sử dụng để phân công dự án thẩm định phù hợp.</Text>
            {(!catalog || !selected) && !catalogError && !selectionError && <Text style={shared.muted}>Đang tải chuyên ngành…</Text>}
            {!!catalogError && <Text accessibilityRole="alert" style={shared.error}>{catalogError}</Text>}
            {!!selectionError && <Text accessibilityRole="alert" style={shared.error}>{selectionError}</Text>}
            {(catalogError || selectionError || needsReload) && <Button title="Tải lại chuyên ngành" variant="outline" disabled={busy} onPress={() => { setError(''); setCatalog(null); setSelected(null); setCatalogError(''); setSelectionError(''); setNeedsReload(false); setReload(value => value + 1); }} />}
            {catalog && selected && <>
              <View style={s.chips}>{selected.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Bỏ ${item.name}`} disabled={busy || needsReload} style={s.chip} onPress={() => setSelected(current => current!.filter(value => value.id !== item.id))}><Text style={shared.body}>{catalog.find(option => option.id === item.id)?.name ?? `${item.name} (không còn hiệu lực)`} ×</Text></Pressable>)}</View>
              {!!unavailable.length && <Text style={shared.error}>Một số chuyên ngành đã ngừng hoạt động. Vui lòng kiểm tra và bỏ các lựa chọn không còn hợp lệ trước khi lưu.</Text>}
              {!selected.length && <Text style={shared.muted}>Nếu không chọn chuyên ngành nào, bạn sẽ không được xét phân công dự án mới.</Text>}
              <Button title={expanded ? 'Đóng danh sách chuyên ngành' : 'Chọn chuyên ngành của bạn'} variant="outline" disabled={busy || needsReload} onPress={() => setExpanded(value => !value)} />
              {expanded && <View style={s.options}>
                <ProfileTextInput label="Tìm chuyên ngành" value={query} onChangeText={setQuery} editable={!busy && !needsReload} />
                {!catalog.some(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) && <Text style={shared.muted}>Không tìm thấy chuyên ngành phù hợp.</Text>}
                {catalog.filter(item => item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(item => {
                  const checked = selected.some(value => value.id === item.id);
                  return <Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: busy || needsReload || (!checked && selected.length >= 30) }} disabled={busy || needsReload || (!checked && selected.length >= 30)} style={s.option} onPress={() => setSelected(current => checked ? current!.filter(value => value.id !== item.id) : [...current!, item])}><Text style={shared.body}>{checked ? '☑' : '☐'} {optionLabel(item)}</Text></Pressable>;
                })}
              </View>}
              <Text style={shared.muted}>{selected.length}/30 chuyên ngành</Text>
            </>}
          </View> : <View key={key} style={s.field}>
            <ProfileTextInput label={label} autoFocus={index === 0} value={draft[key]} onChangeText={value => setDraft(current => ({ ...current, [key]: value }))}
              editable={!busy} maxLength={limit} multiline={!['yearsOfExperience', 'phone', 'contactEmail'].includes(key)} minimumHeight={key === 'bio' ? 120 : 46}
              keyboardType={key === 'yearsOfExperience' ? 'number-pad' : key === 'phone' ? 'phone-pad' : key === 'contactEmail' ? 'email-address' : 'default'}
              autoCorrect={section === 'links' || key === 'contactEmail' ? false : undefined}
              autoCapitalize={section === 'links' || key === 'contactEmail' ? 'none' : 'sentences'} />
            {key === 'yearsOfExperience' && <Text style={shared.muted}>Nhập số nguyên từ 0 đến 80.</Text>}
            {section === 'links' && <Text style={shared.muted}>Nhập liên kết bắt đầu bằng https:// hoặc http://.</Text>}
          </View>)}
          {!editsExpertise && (confirmClear ? <View style={s.clearConfirm}><Text style={shared.body}>Xóa thông tin trong phần {config.title}? Các phần khác được giữ lại.</Text><Button title="Xác nhận xóa" variant="outline" disabled={busy} onPress={() => void submit(true)} style={s.compact} textStyle={s.label} /><Pressable accessibilityRole="button" disabled={busy} onPress={() => setConfirmClear(false)} style={s.keep}><Text style={shared.link}>Giữ lại thông tin</Text></Pressable></View>
            : <Pressable accessibilityRole="button" accessibilityLabel={`Xóa thông tin ${config.title}`} disabled={busy} onPress={() => setConfirmClear(true)} style={s.clear}><Text style={s.clearLabel}>Xóa thông tin phần này</Text></Pressable>)}
        </ScrollView>
        <View style={s.footer}><Button title="Hủy" variant="outline" disabled={busy} onPress={close} style={s.compact} textStyle={s.label} /><Button title="Lưu thay đổi" disabled={!canSave} loading={busy} onPress={() => void submit()} style={s.compact} textStyle={s.label} /></View>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
const s = StyleSheet.create({
  overlay: { flex: 1, padding: 16, backgroundColor: 'rgba(16,40,75,0.4)', alignItems: 'center', justifyContent: 'center' },
  dialog: { width: '100%', maxWidth: 560, maxHeight: '90%', borderRadius: 16, overflow: 'hidden', backgroundColor: colors.surface },
  header: { padding: 20, gap: 12, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.border }, scroll: { flexShrink: 1 }, form: { padding: 20, gap: 18 },
  headerIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' }, headerCopy: { flex: 1, minWidth: 0, gap: 4 },
  title: { color: colors.navy, fontSize: 18, fontWeight: '700' }, subtitle: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 }, close: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  field: { gap: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.primaryLight },
  options: { gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: 10 }, option: { minHeight: 38, justifyContent: 'center', borderBottomWidth: 1, borderColor: colors.border },
  footer: { padding: 16, flexDirection: 'row', justifyContent: 'flex-end', gap: 8, borderTopWidth: 1, borderTopColor: colors.border },
  compact: { minHeight: 38, paddingHorizontal: 16, borderRadius: 8 }, label: { fontSize: 13, fontWeight: '600' },
  clear: { alignSelf: 'flex-start', minHeight: 40, justifyContent: 'center' }, clearLabel: { fontSize: 12, color: colors.error },
  clearConfirm: { gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border }, keep: { alignItems: 'center', minHeight: 40, justifyContent: 'center' },
});
