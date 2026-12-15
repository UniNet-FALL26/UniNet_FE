import { Image, Pressable, StyleSheet, Text, View, type TextProps } from 'react-native';
import { colors } from '@/constants/colors';
import type { PortfolioProject } from '@/types/portfolio';

export function isVerifiedProject(project: PortfolioProject) {
  const status = project.verification?.status;
  return !!project.projectId && (status === 1 || status === 'Verified');
}

export function PortfolioProjectVerificationBadge({ project, reserveSpace = false }: { project: PortfolioProject; reserveSpace?: boolean }) {
  const status = project.verification?.status;
  if (project.verification) {
    const label = isVerifiedProject(project) ? 'Đạt thẩm định'
      : status === 0 || status === 'Pending' ? 'Chờ thẩm định'
      : status === 2 || status === 'Failed' || status === 'Rejected' ? 'Không đạt'
      : status === 3 || status === 'Cancelled' || status === 'Canceled' ? 'Đã hủy'
      : null;
    if (label) return <View style={[styles.badge, !isVerifiedProject(project) && styles.neutral]}>
      {status === 'Verified' && <Image source={require('@/assets/images/uninet-mark.png')} style={styles.mark} resizeMode="contain" accessible={false} />}
      <Text style={[styles.verified, !isVerifiedProject(project) && styles.neutralText]}>{label}</Text>
    </View>;
  }
  return reserveSpace ? <View aria-hidden style={styles.verifiedPlaceholder} /> : null;
}

export function PortfolioProjectScore({ project }: { project: PortfolioProject }) {
  const score = project.verification?.totalScore;
  if (typeof score !== 'number' || !Number.isFinite(score)) return null;
  return <Text style={styles.assessor}>Điểm thẩm định: {score.toLocaleString('vi-VN', { maximumFractionDigits: 4 })}/100</Text>;
}

export function PortfolioProjectAssessor({ project, onOpen }: { project: PortfolioProject; onOpen?: (userId: string) => void }) {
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
    {!isVerifiedProject(project) && <PortfolioProjectVerificationBadge project={project} />}
  </View>;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 4 },
  title: { flexShrink: 1 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.projectCompletedBackground, borderRadius: 5,
    alignSelf: 'flex-start', paddingHorizontal: 6, paddingVertical: 2, minHeight: 23 },
  mark: { width: 15, height: 15 },
  verified: { color: '#166534', fontSize: 14, lineHeight: 19, fontWeight: '700' },
  verifiedPlaceholder: { height: 23 },
  neutral: { backgroundColor: '#F0F3F7' },
  neutralText: { color: colors.textSecondary },
  assessorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  assessorAvatar: { width: 20, height: 20, borderRadius: 10 },
  assessor: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
  assessorLink: { color: colors.primary, textDecorationLine: 'underline' },
});
