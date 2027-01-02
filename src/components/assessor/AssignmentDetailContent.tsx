import { ProjectVersionBadge } from '@/components/projects/hub/ProjectVersionBadge';
import { ProfileSkillIcon } from '@/components/profile/ProfileSkillIcon';
import { useState, type ReactNode } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SymbolView } from 'expo-symbols';
import type { AssignmentDetail, AssignmentUser, AssessorProject, DraftAssessment, AssessmentResult, AssignmentReport } from '@/services/assessor.service';
import { AssignmentStatus, assessorDate } from './assessor-ui';
import { colors } from '@/constants/colors';

export type DetailTab = 'results' | 'info' | 'schedule' | 'report' | 'history';
const hasText = (value: string | null | undefined) => !!value?.trim();
export function detailTabs(data: AssignmentDetail, active: boolean, canReport: boolean) {
  return [
    ...(data.report ? [{ key: 'results' as const, label: 'Kết quả' }] : []),
    { key: 'info' as const, label: 'Thông tin' },
    ...(active || data.assignment.scheduledStartAt || data.assignment.scheduledEndAt || data.assignment.meetingStartAt || data.assignment.meetingEndAt ? [{ key: 'schedule' as const, label: 'Lịch làm việc' }] : []),
    ...(canReport ? [{ key: 'report' as const, label: 'Lập báo cáo' }] : []),
    ...(data.assignment.assignedAt || data.assignment.completedAt || data.report?.submittedAt ? [{ key: 'history' as const, label: 'Nhật ký' }] : []),
  ];
}
export function DetailHeader({ data, tab, onTab, active, canReport }: { data: AssignmentDetail; tab: DetailTab; onTab: (tab: DetailTab) => void; active: boolean; canReport: boolean }) {
  const narrow = useWindowDimensions().width < 700;
  const [imageFailed, setImageFailed] = useState(false);
  const { project, assignment, report } = data;
  const logoUrl = project.logoUrl?.trim() || project.imageUrl;
  const steps = [
    { title: 'Xem xét', value: assignment.assignedAt, done: !!assignment.assignedAt },
    { title: 'Thẩm định', value: assignment.meetingEndAt || assignment.meetingStartAt, done: !!assignment.meetingEndAt },
    { title: 'Hoàn thiện', value: report?.submittedAt || assignment.completedAt, done: !!report || assignment.status === 1 },
  ];
  return <>
    <View role="region" accessibilityLabel="Chi tiết thẩm định" style={[styles.hero, narrow && styles.mobileHero]}>
      <View style={styles.heroMain}>{hasText(logoUrl) && !imageFailed && <Image source={{ uri: logoUrl! }} accessibilityLabel="Ảnh dự án" onError={() => setImageFailed(true)} style={styles.projectImage} />}<View style={styles.heroCopy}><Text style={styles.eyebrow}>Hồ sơ thẩm định</Text><Text role="heading" aria-level={1} style={[styles.heroTitle, narrow && styles.mobileHeroTitle]}>{project.title}</Text><ProjectVersionBadge version={data.projectVersion} legacy /></View></View>
      <View style={styles.heroStatus}><AssignmentStatus status={assignment.status} compact />{report?.submittedAt && <><Text style={styles.heroSubtitle}>Đã gửi báo cáo chính thức</Text><Text style={styles.heroSubtitle}>{assessorDate(report.submittedAt)}</Text></>}</View>
    </View>
    <View style={styles.steps}>{steps.map((step, i) => <View key={step.title} style={[styles.step, narrow && styles.mobileStep]}><View style={[styles.stepMark, step.done && (i === 2 ? styles.greenMark : styles.blueMark)]}><Text style={[styles.stepNumber, step.done && styles.white]}>{step.done ? '✓' : i + 1}</Text></View><View style={[styles.progressStepCopy, narrow && styles.mobileStepCopy]}><Text style={styles.stepTitle}>{step.title}</Text>{step.value && <Text style={styles.small}>{assessorDate(step.value)}</Text>}</View></View>)}</View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabs} accessibilityRole="tablist">{detailTabs(data, active, canReport).map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: tab === item.key }} onPress={() => onTab(item.key)} style={[styles.tab, narrow && { minHeight: 44 }, tab === item.key && styles.activeTab]}><Text style={[styles.tabText, tab === item.key && styles.activeTabText]}>{item.label}</Text></Pressable>)}</ScrollView>
  </>;
}
export function DetailSection({ title, children, embedded = false, projectSection = false }: { title: string; children: ReactNode; embedded?: boolean; projectSection?: boolean }) {
  return <View role="region" accessibilityLabel={title} style={[styles.section, embedded && styles.embeddedSection]}><View style={[styles.sectionHeading, projectSection && styles.projectSectionHeading]}>{projectSection && <View style={styles.sectionAccent} />}<Text role="heading" aria-level={2} style={styles.sectionTitle}>{title}</Text></View>{children}</View>;
}
function PersonIdentity({ person, role }: { person: Omit<AssignmentUser, 'userId'> & { userId: string | null }; role?: string | null }) {
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const name = person.fullName?.trim() || person.nickname?.trim() || 'Chưa cập nhật tên';
  const initials = name.split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase();
  return <View style={styles.personRow}>{hasText(person.avatarUrl) && failedAvatar !== person.avatarUrl ? <Image source={{ uri: person.avatarUrl! }} accessibilityLabel={name} onError={() => setFailedAvatar(person.avatarUrl)} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarInitials}>{initials}</Text></View>}<View style={styles.personCopy}><Text style={styles.bold}>{name}</Text>{hasText(person.nickname) && <Text style={styles.small}>@{person.nickname?.trim().replace(/^@/, '')}</Text>}{hasText(role) && <Text style={styles.small}>{role}</Text>}</View></View>;
}
const outcomeLabels: Record<number, string> = { 1: 'Đạt thẩm định', 2: 'Không đạt thẩm định' };
export function AssessmentResults({ data }: { data: AssignmentDetail }) {
  return data.report && <VerificationReportContent report={data.report} assessor={data.assignedToUser} />;
}

type ReadableReport = Partial<Pick<AssignmentReport, 'findings' | 'recommendations' | 'submittedAt'>> & {
  outcome?: number | null;
  assessment?: DraftAssessment | AssessmentResult | null;
};

export function VerificationScore({ report, label = 'Tổng điểm', showOutcome = false }: { report?: ReadableReport; label?: string; showOutcome?: boolean }) {
  const assessment = report?.assessment;
  const result = assessment && 'rubric' in assessment ? assessment : null;
  const score = result?.totalScore;
  const known = typeof score === 'number' && Number.isFinite(score);
  const outcome = report?.outcome ?? result?.outcome;
  const outcomeLabel = outcome == null ? undefined : outcomeLabels[outcome];
  return <View role="region" accessibilityLabel={label} style={styles.scoreCard}>
    <View style={styles.scoreHeader}><Text accessibilityRole="header" aria-level={2} style={styles.scoreLabel}>{label}</Text>
      {showOutcome && outcomeLabel && <Text style={[styles.conditionBadge, outcome === 1 ? styles.passBadge : styles.failBadge]}>{outcomeLabel}</Text>}
    </View>
    <Text style={styles.totalScore}>{known ? score.toLocaleString('vi-VN', { maximumFractionDigits: 4 }) : '—'}{known && <Text style={styles.scoreDenominator}>/100</Text>}</Text>
    {known ? <View style={styles.scoreTrack}><View style={[styles.fill, { width: `${Math.max(0, Math.min(100, score))}%` }]} /></View> : <Text style={styles.small}>Chưa có điểm chính thức</Text>}
  </View>;
}

export function VerificationScores({ reports }: { reports: ReadableReport[] }) {
  return <View style={styles.scoreGrid}>{reports.length ? reports.map((report, index) =>
    <VerificationScore key={index} report={report} label={reports.length === 1 ? 'Tổng điểm' : `Tổng điểm · Báo cáo ${index + 1}`} showOutcome={reports.length > 1} />
  ) : <VerificationScore />}</View>;
}

export function VerificationReportContent({ report, assessor, draftRubric, savedAt, hideScore = false, embedded = false, presentation = 'default' }: {
  report: ReadableReport;
  assessor?: AssignmentUser | null;
  draftRubric?: AssignmentDetail['assessmentRubric'];
  savedAt?: string | null;
  hideScore?: boolean;
  embedded?: boolean;
  presentation?: 'default' | 'student-result';
}) {
  const [expanded, setExpanded] = useState<string[]>([]);
  const narrow = useWindowDimensions().width < 700;
  const assessment = report.assessment;
  const result = assessment && 'rubric' in assessment ? assessment : null;
  const rubric = result?.rubric ?? (assessment && 'rubricVersion' in assessment && assessment.rubricVersion === draftRubric?.version ? draftRubric : null);
  const criteria = rubric?.criteria.filter(c => assessment?.scores?.some(row => row?.code === c.code)) ?? [];
  const conditions = rubric?.conditions.filter(c => assessment?.conditions?.some(row => row?.code === c.code)) ?? [];
  return <View style={styles.stack}>
    {!hideScore && (result || report.outcome != null) && <VerificationScore report={report} showOutcome />}
    {assessor && <DetailSection embedded={embedded} title="Người thẩm định"><PersonIdentity person={assessor} /></DetailSection>}
    {savedAt && <Text style={styles.small}>Lưu lúc {assessorDate(savedAt)}</Text>}
    {report.submittedAt && <Text style={styles.small}>Nộp lúc {assessorDate(report.submittedAt)}</Text>}

    {rubric && (presentation === 'student-result'
      ? typeof rubric.passingScore === 'number' && Number.isFinite(rubric.passingScore) && rubric.passingScore >= 0 && rubric.passingScore <= 100 && <Text style={styles.small}>Để đạt thẩm định thì điểm số đạt được phải lớn hơn hoặc bằng {rubric.passingScore} cho các tiêu chí và đạt hết các điều kiện bắt buộc</Text>
      : <Text style={styles.small}>{rubric.code} · Phiên bản {rubric.version} · Ngưỡng đạt {rubric.passingScore}/100</Text>)}

    {!!criteria.length && assessment && <DetailSection embedded={embedded} title="Đánh giá theo tiêu chí"><View style={styles.rows}>{criteria.map(c => {
      const row = assessment.scores?.find(row => row?.code === c.code)!;
      const open = !assessor || expanded.includes(c.code), canExpand = hasText(row.reason) || hasText(row.evidence);
      return <View key={c.code} style={styles.criterion}><Pressable accessibilityRole="button" accessibilityLabel={`Chi tiết tiêu chí ${c.name}`} accessibilityState={{ expanded: open }} disabled={!canExpand || !assessor} onPress={() => setExpanded(previous => open ? previous.filter(code => code !== c.code) : [...previous, c.code])} style={styles.criterionHeading}><View style={styles.criterionCopy}><Text style={styles.bold}>{c.name}</Text><Text style={styles.small}>Trọng số: {c.weight}%</Text></View><Text style={styles.points}>{row.score == null ? 'Chưa chấm' : `${row.score.toLocaleString('vi-VN')}/100`}</Text>{!narrow && row.score != null && <View style={styles.track}><View style={[styles.fill, { width: `${Math.max(0, Math.min(100, row.score))}%` }]} /></View>}{canExpand && assessor && <SymbolView name={{ ios: open ? 'chevron.up' : 'chevron.down', android: open ? 'keyboard_arrow_up' : 'keyboard_arrow_down', web: open ? 'keyboard_arrow_up' : 'keyboard_arrow_down' }} size={18} tintColor={colors.textSecondary} />}</Pressable>{open && canExpand && <View style={styles.reason}>{hasText(row.reason) && <Text selectable style={styles.body}>Nhận xét: {row.reason}</Text>}{hasText(row.evidence) && <><Text style={styles.bold}>Minh chứng</Text><Text style={styles.body}>{row.evidence}</Text></>}</View>}</View>;
    })}</View></DetailSection>}
    {!!conditions.length && assessment && <DetailSection embedded={embedded} title="Điều kiện bắt buộc"><View style={styles.rows}>{conditions.map(c => { const row = assessment.conditions?.find(row => row?.code === c.code)!; return <View key={c.code} style={styles.condition}><View style={styles.conditionHeading}><Text style={[styles.conditionMark, row.passed === true && styles.success]}>{row.passed === true ? '✓' : row.passed === false ? '✕' : '–'}</Text><Text style={[styles.body, styles.flex]}>{c.description}</Text><Text style={[styles.conditionBadge, row.passed === true ? styles.passBadge : row.passed === false ? styles.failBadge : styles.unknownBadge]}>{row.passed === true ? 'Đạt' : row.passed === false ? 'Không đạt' : 'Chưa đánh giá'}</Text></View>{hasText(row.reason) && <Text selectable style={styles.conditionReason}>Nhận xét: {row.reason}</Text>}</View>; })}</View></DetailSection>}
    {hasText(report.recommendations) && <DetailSection embedded={embedded} title="Khuyến nghị"><Text selectable style={styles.body}>{report.recommendations}</Text></DetailSection>}
    {hasText(report.findings) && <DetailSection embedded={embedded} title="Kết quả kiểm tra"><Text selectable style={styles.body}>{report.findings}</Text></DetailSection>}
  </View>;
}
export function ProjectInformation({ data, onLinkError }: { data: AssignmentDetail; onLinkError: (message: string) => void }) {
  const [layoutWidth, setLayoutWidth] = useState(0);
  const wide = layoutWidth >= 900;
  const { project, assignment } = data;
  const external = project.externalDetails;
  const summary = project.description?.trim() || external?.description;
  const externalDates = [projectDate(external?.startDate), projectDate(external?.endDate)].filter(Boolean);
  const info = [
    ['Chuyên ngành', project.specialization?.name],
    ['Thời điểm lưu phiên bản', data.projectSnapshotCapturedAt && assessorDate(data.projectSnapshotCapturedAt)],
    ['Ngày phân công', assignment.assignedAt && assessorDate(assignment.assignedAt)],
    [assignment.reportDueAtIsEstimated ? 'Hạn báo cáo (dự kiến)' : 'Hạn báo cáo', assignment.reportDueAt && assessorDate(assignment.reportDueAt)],
    ['Nhắc nộp báo cáo', assignment.reportReminder && Date.now() >= Date.parse(assignment.reportReminder.remindAt) ? (Date.now() >= Date.parse(assignment.reportReminder.dueAt) ? 'Đã quá hạn nộp báo cáo' : 'Sắp đến hạn nộp báo cáo (trong 24 giờ)') : null],
  ].filter(([, value]) => hasText(value));

  return <View testID="assessment-project-info" onLayout={event => setLayoutWidth(event.nativeEvent.layout.width)} style={[styles.infoLayout, wide && styles.wideInfo]}>
    <View style={styles.infoMain}>
      {hasText(summary) && <DetailSection projectSection title="Giới thiệu dự án"><Text selectable style={styles.body}>{summary}</Text></DetailSection>}
      <ProjectDossier project={project} onLinkError={onLinkError} column="main" />
    </View>
    <View style={[styles.sidebar, wide && styles.wideSidebar]}>
      {!!info.length && <DetailSection projectSection title="Thông tin chung">{info.map(([label, value]) => (
        <View key={label} style={styles.infoRow}><Text style={styles.small}>{label}</Text><Text selectable style={styles.infoValue}>{value}</Text></View>
      ))}</DetailSection>}
      {external && (externalDates.length > 0 || hasText(external.submitterRole) || hasText(external.submitterContribution)) &&
        <DetailSection projectSection title="Thông tin thực hiện">
          {!!externalDates.length && <Text style={styles.body}>{externalDates.join(' → ')}</Text>}
          {hasText(external.submitterRole) && <Text style={styles.body}>Vai trò người nộp: {external.submitterRole}</Text>}
          {hasText(external.submitterContribution) && <Text style={styles.body}>{external.submitterContribution}</Text>}
        </DetailSection>}
      <ProjectDossier project={project} onLinkError={onLinkError} column="sidebar" />
      {!!external?.members?.length && <DetailSection projectSection title="Thành viên được khai báo">
        {external.members.map((member, index) => <View key={index} style={styles.memberCard}>
          <Text style={styles.bold}>{member.name}</Text><Text style={styles.small}>{member.role}</Text>
        </View>)}
      </DetailSection>}
      <DetailSection projectSection title={external ? 'Thành viên trên nền tảng' : 'Thành viên'}>
        {project.members?.length ? project.members.map(member => <View key={member.userId} style={styles.memberCard}><PersonIdentity person={member} role={member.role} /></View>)
          : <Text style={styles.small}>Chưa có thông tin thành viên.</Text>}
      </DetailSection>
    </View>
  </View>;
}
const technologyGap = 8;
// Measure the container, not the viewport or the number of items in the final row.
export function technologyGridLayout(width: number) {
  if (!Number.isFinite(width) || width <= 0) return { columns: 1, itemWidth: 140 };
  const columns = Math.min(5, Math.max(1, Math.floor((width + technologyGap) / (120 + technologyGap))));
  return { columns, itemWidth: Math.floor((width - (columns - 1) * technologyGap) / columns) };
}
function TechnologyGrid({ technologies }: { technologies: string[] }) {
  const [width, setWidth] = useState(0);
  const { itemWidth } = technologyGridLayout(width);
  return <View testID="assessment-technology-grid" onLayout={event => setWidth(event.nativeEvent.layout.width)} style={styles.skillList}>
    {technologies.map((name, index) => <View key={name + '-' + index} testID="assessment-technology-item" style={[styles.skillChip, { width: itemWidth }]}>
      <ProfileSkillIcon name={name} bundledFallback style={styles.skillIcon} />
      <Text style={styles.skillName}>{name}</Text>
    </View>)}
  </View>;
}
function DossierValues({ values, bullets = false }: { values: (string | null | undefined)[]; bullets?: boolean }) {
  return <View style={styles.dossierValues}>{values.map((value, index) => bullets
    ? <View key={index} style={styles.bulletRow}><View style={styles.bulletDot} /><Text selectable style={[styles.body, styles.flex]}>{value}</Text></View>
    : <Text key={index} selectable style={styles.body}>{value}</Text>)}</View>;
}
function projectDate(value?: string | null) {
  if (!value) return null;
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ? value.split('-').reverse().join('/') : assessorDate(value);
}

export function ProjectDossier({ project, onLinkError, embedded = false, hideResources = false, hideRecruitment = false, documentsInSidebar = false, versionSavedAt, column = 'all' }: { project: AssessorProject; onLinkError: (message: string) => void; embedded?: boolean; hideResources?: boolean; hideRecruitment?: boolean; documentsInSidebar?: boolean; versionSavedAt?: string | null; column?: 'all' | 'main' | 'sidebar' }) {
  const details = project.details;
  const external = project.externalDetails;
  const results = details?.results;
  const fields = [
    { label: 'Vấn đề', values: [results?.problem] },
    { label: 'Giải pháp', values: [results?.solution] },
    { label: 'Mục tiêu', values: results?.objectives ?? [] },
    { label: 'Sản phẩm dự kiến', values: [results?.expectedProduct] },
    { label: 'Giá trị dự kiến', values: [results?.expectedValue] },
    { label: 'Hướng phát triển', values: [results?.expectedGrowth] },
    { label: 'Kết quả đạt được', values: results?.achievements ?? [] },
  ].map(field => ({ ...field, values: field.values.filter(hasText) })).filter(field => field.values.length);
  const problemSolution = fields.filter(field => field.label === 'Vấn đề' || field.label === 'Giải pháp');
  const otherFields = fields.filter(field => !problemSolution.includes(field));
  const dates = [
    ['Ngày bắt đầu', projectDate(details?.startDate)],
    ['Ngày kết thúc thực tế', projectDate(details?.actualEndDate)],
    ['Ngày hoàn thành', projectDate(details?.completedAt)],
    ['Ngày lưu phiên bản', projectDate(versionSavedAt ?? undefined)],
  ].filter(([, value]) => value);
  const features = [...new Set([...(details?.features ?? []), ...(external?.features ?? [])])].filter(hasText);
  const documents = details?.documents ?? [];
  const media = details?.media ?? [];
  const links = [...(details?.links ?? [])];
  if (external?.repositoryUrl) links.push({ label: 'Mã nguồn', url: external.repositoryUrl });
  if (external?.demoUrl) links.push({ label: 'Sản phẩm minh họa', url: external.demoUrl });
  const recruitment = project.recruitment;

  const resource = (label: string, url: string, key: string, kind: 'document' | 'media' | 'link' = 'link') => (
    <Pressable key={key} accessibilityRole="link" style={styles.resource} onPress={() => {
      onLinkError('');
      void openEvidence(url, onLinkError);
    }}>
      <View style={styles.resourceIcon}><SymbolView name={kind === 'document' ? { ios: 'doc.text', android: 'description', web: 'description' } : kind === 'media' ? { ios: 'photo.on.rectangle', android: 'image', web: 'image' } : { ios: 'link', android: 'link', web: 'link' }} size={18} tintColor={colors.primary} /></View>
      <Text style={styles.resourceLabel}>{label || url}</Text>
      <SymbolView name={{ ios: 'arrow.up.right', android: 'open_in_new', web: 'open_in_new' }} size={16} tintColor={colors.textSecondary} />
    </Pressable>
  );

  const main = column !== 'sidebar', sidebar = column !== 'main';
  return <>
    {main && hasText(details?.description) && details?.description !== project.description && <DetailSection projectSection embedded={embedded} title="Mô tả chi tiết"><Text selectable style={styles.body}>{details?.description}</Text></DetailSection>}
    {sidebar && !!project.technologies?.length && <DetailSection projectSection embedded={embedded} title="Công nghệ"><TechnologyGrid technologies={project.technologies} /></DetailSection>}
    {main && !!features.length && <DetailSection projectSection embedded={embedded} title="Tính năng chính"><DossierValues values={features} bullets /></DetailSection>}
    {main && !!fields.length && <DetailSection projectSection embedded={embedded} title="Kết quả dự án">
      {!!problemSolution.length && <View style={styles.problemSolution}>{problemSolution.map(field => <View key={field.label} style={[styles.contextTile, field.label === 'Vấn đề' ? styles.problemTile : styles.solutionTile]}>
        <Text style={[styles.dossierFieldTitle, { color: field.label === 'Vấn đề' ? colors.error : colors.success }]}>{field.label}</Text>
        <DossierValues values={field.values} />
      </View>)}</View>}
      {otherFields.map(field => <View key={field.label} style={styles.dossierField}>
        <Text style={styles.dossierFieldTitle}>{field.label}</Text>
        <DossierValues values={field.values} bullets={field.label === 'Mục tiêu' || field.label === 'Kết quả đạt được' || field.values.length > 1} />
      </View>)}</DetailSection>}
    {sidebar && !!dates.length && <DetailSection projectSection embedded={embedded} title="Mốc thời gian">{dates.map(([label, value]) => <View key={label} style={styles.infoRow}>
      <Text style={styles.small}>{label}</Text><Text style={styles.infoValue}>{value}</Text>
    </View>)}</DetailSection>}
    {(documentsInSidebar ? sidebar : main) && !hideResources && <DetailSection projectSection embedded={embedded} title="Tài liệu đính kèm">{documents.length
      ? documents.map((file, index) => resource(file.name, file.url, String(index), 'document'))
      : <Text style={styles.small}>Chưa có tài liệu đính kèm</Text>}
    </DetailSection>}
    {main && !hideResources && !!media.length && <DetailSection projectSection embedded={embedded} title="Ảnh và video">{media.map((file, index) => resource(file.name, file.url, String(index), 'media'))}</DetailSection>}
    {main && !!links.length && <DetailSection projectSection embedded={embedded} title="Liên kết">{links.map((link, index) => resource(link.label, link.url, String(index)))}</DetailSection>}
    {sidebar && !hideRecruitment && recruitment && <DetailSection projectSection embedded={embedded} title="Tuyển thành viên">
      <Text style={styles.bold}>{['Bản nháp', 'Đang tuyển', 'Đã đóng'][recruitment.status]}</Text>
      {!!recruitment.description && <Text style={styles.body}>{recruitment.description}</Text>}
      {!!recruitment.deadline && <Text style={styles.body}>Hạn tuyển: {projectDate(recruitment.deadline)}</Text>}
      {(recruitment.positions ?? []).map(position => <View key={position.id}>
        <Text style={styles.bold}>{position.name} · {position.quantity} người</Text>
        {!!position.jobDescription && <Text style={styles.body}>{position.jobDescription}</Text>}
        {!!position.technologies?.length && <Text style={styles.body}>Công nghệ: {position.technologies.join(', ')}</Text>}
        {!!position.skills?.length && <Text style={styles.body}>Kỹ năng: {position.skills.join(', ')}</Text>}
        {!!position.requirements?.length && <Text style={styles.body}>Yêu cầu: {position.requirements.join(', ')}</Text>}
        {!!position.benefits?.length && <Text style={styles.body}>Quyền lợi: {position.benefits.join(', ')}</Text>}
      </View>)}
    </DetailSection>}
  </>;
}

export async function openEvidence(value: string, onError: (message: string) => void) {
  try { const url = new URL(value); if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) throw new Error(); await Linking.openURL(url.href); }
  catch { onError('Không mở được tệp hoặc liên kết. Vui lòng thử lại.'); }
}
export function AssignmentHistory({ data }: { data: AssignmentDetail }) {
  const a = data.assignment;
  const events = [{ title: 'Được phân công thẩm định', at: a.assignedAt }, { title: 'Bắt đầu buổi thẩm định', at: a.meetingStartAt }, { title: 'Kết thúc buổi thẩm định', at: a.meetingEndAt }, { title: 'Gửi báo cáo chính thức', at: data.report?.submittedAt }, { title: 'Hoàn thành thẩm định', at: a.completedAt }].filter(event => event.at).sort((a, b) => new Date(a.at!).getTime() - new Date(b.at!).getTime());
  return events.length ? <DetailSection title="Nhật ký thẩm định">{events.map(event => <View key={event.title} style={styles.historyRow}><View style={styles.historyDot} /><View style={styles.stepCopy}><Text style={styles.bold}>{event.title}</Text><Text style={styles.small}>{assessorDate(event.at)}</Text></View></View>)}</DetailSection> : null;
}
const styles = StyleSheet.create({
  hero: { backgroundColor: 'white', borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  mobileHero: { padding: 12, flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  heroMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }, heroCopy: { flex: 1, gap: 4 },
  projectImage: { width: 56, height: 56, borderRadius: 10 }, eyebrow: { color: colors.textSecondary, fontSize: 11, fontWeight: '500' },
  heroTitle: { color: colors.textPrimary, fontSize: 22, lineHeight: 30, fontWeight: '700' }, mobileHeroTitle: { fontSize: 18, lineHeight: 25 },
  heroSubtitle: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 }, heroStatus: { alignItems: 'flex-start', gap: 4 },
  steps: { flexDirection: 'row', gap: 12, borderRadius: 14, padding: 16, backgroundColor: 'white', borderWidth: 1, borderColor: colors.border },
  step: { flex: 1, flexBasis: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, mobileStep: { flexDirection: 'column', gap: 6 },
  progressStepCopy: { minWidth: 0, flexShrink: 1, gap: 2 }, mobileStepCopy: { alignItems: 'center' }, stepCopy: { flex: 1, gap: 3 },
  stepMark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F0F3F7' }, stepNumber: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
  blueMark: { backgroundColor: colors.primary }, greenMark: { backgroundColor: '#21845A' }, stepTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
  tabScroll: { flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderBottomColor: colors.border }, tabs: { gap: 8, flexDirection: 'row' },
  tab: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' }, activeTab: { borderBottomColor: colors.primary },
  tabText: { fontSize: 13, fontWeight: '500', color: colors.textSecondary }, activeTabText: { color: colors.primary, fontWeight: '600' }, white: { color: 'white' },
  resource: { minHeight: 48, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: colors.border, backgroundColor: '#F8FAFE', flexDirection: 'row', alignItems: 'center', gap: 10 },
  resourceIcon: { width: 30, height: 30, borderRadius: 7, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  resourceLabel: { color: colors.primary, fontSize: 13, lineHeight: 19, fontWeight: '500', flex: 1, minWidth: 0 },
  stack: { gap: 16 }, section: { backgroundColor: 'white', borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center' }, sectionTitle: { fontSize: 16, lineHeight: 23, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  embeddedSection: { borderWidth: 0, padding: 0, paddingTop: 12, borderTopWidth: 1, borderRadius: 0 },
  scoreGrid: { gap: 12 },
  scoreCard: { minWidth: 0, padding: 16, gap: 10, borderRadius: 12, backgroundColor: '#F1F6FF', borderWidth: 1, borderColor: '#DCE8FD' },
  scoreHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  scoreLabel: { fontSize: 13, fontWeight: '600', color: colors.primaryDark },
  scoreTrack: { height: 6, backgroundColor: '#DCE8FD', borderRadius: 3, overflow: 'hidden' },
  resultBanner: { padding: 12, borderRadius: 6, backgroundColor: '#F7F9FC', flexDirection: 'row', alignItems: 'center', gap: 20 }, neutralBanner: { backgroundColor: '#F7F9FC' },
  mobileResult: { flexDirection: 'column', alignItems: 'flex-start', gap: 8 }, scoreBlock: { minWidth: 120, gap: 3 }, totalScore: { fontSize: 34, lineHeight: 42, fontWeight: '700', color: colors.primaryDark, fontVariant: ['tabular-nums'] },
  scoreDenominator: { fontSize: 14, fontWeight: '500', color: colors.textSecondary }, success: { color: colors.success },
  rows: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, overflow: 'hidden' }, criterion: { borderBottomWidth: 1, borderBottomColor: colors.border },
  criterionHeading: { padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'white', minHeight: 44 },
  criterionCopy: { flex: 1, minWidth: 0, gap: 2 }, bold: { color: colors.textPrimary, fontSize: 13, lineHeight: 20, fontWeight: '600' }, small: { color: colors.textSecondary, fontSize: 12, lineHeight: 19 },
  points: { color: colors.primaryDark, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] }, track: { width: 72, height: 5, backgroundColor: colors.primaryLight, borderRadius: 2, overflow: 'hidden' }, fill: { height: '100%', borderRadius: 2, backgroundColor: colors.primary },
  reason: { padding: 12, gap: 6, backgroundColor: '#F8FAFE' }, body: { color: '#344257', fontSize: 14, lineHeight: 22 },
  condition: { padding: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: colors.border }, conditionHeading: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  conditionMark: { width: 14, fontSize: 14, color: colors.textSecondary }, flex: { flex: 1, minWidth: 0 }, conditionBadge: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, fontSize: 12, fontWeight: '600' },
  passBadge: { backgroundColor: '#EDF6F0', color: '#21845A' }, failBadge: { backgroundColor: '#FCF1F2', color: '#BD3542' }, unknownBadge: { backgroundColor: '#F0F3F7', color: colors.textSecondary }, conditionReason: { fontSize: 13, lineHeight: 20, color: colors.textSecondary, paddingLeft: 20 },
  conclusions: { flexDirection: 'row', gap: 10 }, mobileConclusions: { flexDirection: 'column' }, conclusion: { flex: 1, borderRadius: 6, padding: 12, gap: 8, borderWidth: 1, borderColor: colors.border }, greenPanel: { backgroundColor: 'white' }, bluePanel: { backgroundColor: 'white' },
  panelTitle: { color: colors.textPrimary, fontSize: 13, lineHeight: 20, fontWeight: '600' }, findings: { gap: 6 },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: 8 }, personCopy: { flex: 1, minWidth: 0, gap: 2 }, avatar: { width: 38, height: 38, borderRadius: 19 },
  avatarFallback: { backgroundColor: '#F0F3F7', alignItems: 'center', justifyContent: 'center' }, avatarInitials: { color: colors.textSecondary, fontWeight: '600', fontSize: 11 },
  projectSectionHeading: { gap: 8, paddingBottom: 10, borderBottomWidth: 1, borderColor: '#EDF2F8' },
  sectionAccent: { width: 3, height: 18, borderRadius: 2, backgroundColor: colors.primary },
  skillList: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: technologyGap, alignItems: 'stretch', justifyContent: 'flex-start' },
  skillChip: { maxWidth: '100%', minHeight: 46, flexGrow: 0, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 9, backgroundColor: '#F3F6FC', borderWidth: 1, borderColor: '#E5ECF7' },
  skillIcon: { width: 20, height: 20, resizeMode: 'contain', flexShrink: 0 },
  skillName: { flex: 1, minWidth: 0, color: colors.primaryDark, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  dossierValues: { gap: 6 }, bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  bulletDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary, marginTop: 9, flexShrink: 0 },
  problemSolution: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  contextTile: { flexGrow: 1, flexBasis: 220, minWidth: 0, maxWidth: '100%', gap: 8, padding: 12, borderRadius: 10 },
  problemTile: { backgroundColor: '#FFF2F2' }, solutionTile: { backgroundColor: '#ECF8EF' },
  dossierField: { gap: 7, paddingTop: 10, borderTopWidth: 1, borderColor: '#EDF2F8' },
  dossierFieldTitle: { color: colors.primaryDark, fontSize: 13, lineHeight: 20, fontWeight: '700' },
  memberCard: { padding: 10, borderWidth: 1, borderColor: '#EDF2F8', borderRadius: 9, backgroundColor: '#F8FAFE', gap: 4 },
  infoLayout: { gap: 16, width: '100%' }, wideInfo: { flexDirection: 'row', alignItems: 'flex-start' }, infoMain: { flex: 1, minWidth: 0, gap: 14 }, sidebar: { gap: 14, minWidth: 0 }, wideSidebar: { flex: 0.7, minWidth: 300 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, paddingVertical: 5, borderBottomWidth: 1, borderColor: '#EDF2F8' }, infoValue: { flex: 1, textAlign: 'right', fontSize: 12, lineHeight: 18, color: colors.textPrimary },
  file: { flexDirection: 'row', gap: 8, alignItems: 'center', paddingVertical: 6 }, historyRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 6 }, historyDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#8190A4', marginTop: 7 },
});
