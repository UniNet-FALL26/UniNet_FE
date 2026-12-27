import { isVerifiedPortfolioProject } from '@/utils/project-versions';
import { Image, Pressable, StyleSheet, Text, View, type TextProps } from 'react-native';
import { colors } from '@/constants/colors';
import type { PortfolioProject, PortfolioProjectVerification } from '@/types/portfolio';

export function verificationStatus(verification?: PortfolioProjectVerification | null) {
  if (!verification) return 'none';
  switch (verification.status) {
    case 0: case 'Pending': return 'pending';
    case 1: case 'Verified': return 'verified';
    case 2: case 'Failed': return 'failed';
    case 3: case 'Cancelled': return 'cancelled';
    default: return 'unknown';
  }
}

export function formatVerificationDate(value?: string | null) {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('/');
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric',
  }) : null;
}

export function verifiedDate(verification?: PortfolioProjectVerification | null) {
  if (!verification || verificationStatus(verification) !== 'verified') return null;
  return formatVerificationDate(verification.verifiedAt === undefined ? verification.finalizedAt : verification.verifiedAt);
}

export function isVerifiedProject(project: PortfolioProject, _historical = false) {
  return isVerifiedPortfolioProject(project);
}

export function PortfolioProjectVerifiedDate({ project, historical = false }: { project: PortfolioProject; historical?: boolean }) {
  const date = isVerifiedProject(project, historical) ? verifiedDate(project.verification) : null;
  return date ? <Text style={styles.assessor}>Ngày đạt thẩm định: {date}</Text> : null;
}

export function PortfolioProjectVerificationBadge({ project, reserveSpace = false, historical = false }: { project: PortfolioProject; reserveSpace?: boolean; historical?: boolean }) {
  if (isVerifiedProject(project, historical)) return <View style={styles.badge}>
    <Image source={require('@/assets/images/uninet-mark.png')} style={styles.mark} resizeMode="contain" accessible={false} />
    <Text style={styles.verified}>Đạt thẩm định</Text>
  </View>;
  return reserveSpace ? <View aria-hidden style={styles.verifiedPlaceholder} /> : null;
}

export function PortfolioProjectScore({ project, historical = false, highlight = false }: { project: PortfolioProject; historical?: boolean; highlight?: boolean }) {
  if (!isVerifiedProject(project, historical)) return null;
  const score = project.verification?.totalScore;
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  return <Text style={highlight ? styles.scoreBadge : styles.assessor}>{highlight ? "Điểm: " : "Điểm thẩm định: "}{score.toLocaleString('vi-VN', { maximumFractionDigits: 4 })}/100</Text>;
}

export function PortfolioProjectAssessor({ project, onOpen, historical = false }: { project: PortfolioProject; onOpen?: (userId: string) => void; historical?: boolean }) {
  if (!isVerifiedProject(project, historical)) return null;
  const assessor = project.verification?.assessor;
  const userId = assessor?.userId?.trim();
  if (!assessor) return null;
  const name = assessor?.fullName?.trim() || assessor?.nickname?.trim() || 'Thẩm định viên';
  const label = `Thẩm định viên: ${name}`;
  const content = <>
    {!!assessor.avatarUrl && <Image source={{ uri: assessor.avatarUrl }} style={styles.assessorAvatar} accessible={false} />}
    <Text style={[styles.assessor, onOpen && userId && styles.assessorLink]}>{label}</Text>
  </>;
  if (!onOpen || !userId) return <View style={styles.assessorRow}>{content}</View>;
  return <Pressable style={styles.assessorRow} accessibilityRole="link" accessibilityLabel={`Xem hồ sơ ${name}`} onPress={event => {
    event.stopPropagation();
    onOpen(userId);
  }}>{content}</Pressable>;
}

export function PortfolioProjectTitle({ project, style, ...props }: Omit<TextProps, 'children'> & { project: PortfolioProject }) {
  if (!isVerifiedProject(project)) return <Text {...props} style={style}>{project.title}</Text>;
  return <View style={styles.titleRow}>
    <Text {...props} style={[style, styles.title]}>{project.title}</Text>
    <PortfolioProjectVerificationBadge project={project} />
  </View>;
}

export function PortfolioProjectDetails({ project, color }: { project: PortfolioProject; color: string }) {
  if (!project.projectId) return null;
  const completedDate = project.completedAt?.slice(0, 10);
  const date = completedDate && /^\d{4}-\d{2}-\d{2}$/.test(completedDate) ? completedDate.split('-').reverse().join('/') : null;
  const style = { color, fontSize: 12, lineHeight: 18 };

  return <View style={{ gap: 4 }}>
    {project.featured && <Text style={[style, { fontWeight: '700' }]}>Dự án nổi bật</Text>}
    {typeof project.role === 'string' && !!project.role && <Text style={style}>Vai trò: {project.role}</Text>}
    {!!date && <Text style={style}>Hoàn thành: {date}</Text>}
    {!!project.personalContribution && <Text style={style}>Đóng góp: {project.personalContribution}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 4 },
  title: { flexShrink: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.projectCompletedBackground, borderRadius: 5,
    alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, minHeight: 23 },
  scoreBadge: { color: '#92400E', fontWeight: '700', fontSize: 12, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 6, backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D' },
  mark: { width: 15, height: 15 },
  verified: { color: '#166534', fontSize: 14, lineHeight: 19, fontWeight: '700' },
  verifiedPlaceholder: { height: 23 },
  assessorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  assessorAvatar: { width: 20, height: 20, borderRadius: 10 },
  assessor: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  assessorLink: { color: colors.primary, textDecorationLine: 'underline' },
});
