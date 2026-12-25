import { useHistoricalPortfolio } from './PortfolioSnapshotContext';
import { ProjectVersionBadge } from '@/components/projects/hub/ProjectVersionBadge';
import { StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { router } from 'expo-router';
import { useDismissDetail } from '@/components/navigation/NavigationDismissContext';
import type { PortfolioProject, ProfileTheme } from '@/types/portfolio';
import { ProjectCard } from '@/components/projects/hub/ProjectCard';
import { FullProjectImage } from '@/components/projects/hub/FullProjectImage';
import { HubIcon, hubColors as c } from '@/components/projects/hub/ProjectHubUI';
import { EditPhoto, useProfileEditing } from './ProfileEditContext';
import { PortfolioProjectAssessor, PortfolioProjectScore, PortfolioProjectVerificationBadge, PortfolioProjectVerifiedDate } from './PortfolioProjectDetails';
import { isSampleLink, profileMedia } from './profile-media';
import { PortfolioLink } from './templates/developer-modern/PortfolioPrimitives';

export function PortfolioProjectCard({ project, width, theme, thumbnail, testID, onNavigate, reserveVerificationSpace }: {
  project: PortfolioProject; width: DimensionValue; theme: ProfileTheme; thumbnail?: boolean; testID?: string; onNavigate?: () => void; reserveVerificationSpace?: boolean;
}) {
  const editing = useProfileEditing();
  const historical = useHistoricalPortfolio();
  const dismissDetail = useDismissDetail();
  const navigateAfterDismiss = (navigate: () => void) => {
    const isDismissing = !!onNavigate || !!dismissDetail;
    onNavigate?.();
    dismissDetail?.();
    // Let a containing modal commit its close before pushing another route.
    if (isDismissing) setTimeout(navigate, 250);
    else navigate();
  };
  const source = profileMedia(project.coverUrl);
  const role = typeof project.role === 'string' ? project.role.trim() : '';
  const completed = project.completedAt ? new Date(project.completedAt) : null;
  const date = completed && !Number.isNaN(completed.getTime()) ? completed.toLocaleDateString('vi-VN') : null;
  return <ProjectCard title={project.title} description={project.description} technologies={project.technologies} width={width} headingLevel={3} testID={testID}
    onOpen={project.projectId && !thumbnail && !editing ? () => navigateAfterDismiss(() => router.push({ pathname: '/group/[id]', params: { id: project.projectId! } })) : undefined}
    cover={source ? <FullProjectImage source={source} label={`Ảnh dự án ${project.title}`} /> : undefined}
    accessory={<EditPhoto color={c.primary} right={8} bottom={8} size={28} entry={{ section: 'projects', item: project, label: `dự án ${project.title}` }} />}
    independentFooter footerStyle={styles.footer} footer={<>
      <ProjectVersionBadge version={project.version} legacy={historical && !!project.projectId} />
      <PortfolioProjectVerificationBadge project={project} reserveSpace={reserveVerificationSpace} historical={historical} />
      <PortfolioProjectScore project={project} historical={historical} />
      <PortfolioProjectVerifiedDate project={project} historical={historical} />
      <PortfolioProjectAssessor project={project} historical={historical} onOpen={thumbnail || editing ? undefined : userId => {
      navigateAfterDismiss(() => router.push({ pathname: '/profile/view/[id]', params: { id: userId, source: 'portfolio-assessor' } }));
      }} />
      {!!project.personalContribution && <Text numberOfLines={2} style={styles.text}>{project.personalContribution}</Text>}
      <View style={styles.meta}>{!isSampleLink(project.url) && <PortfolioLink label="Xem chi tiết" url={project.url} theme={theme} thumbnail={thumbnail} subtle />}{!isSampleLink(project.githubUrl) && <PortfolioLink label="GitHub" url={project.githubUrl} theme={theme} thumbnail={thumbnail} subtle />}</View>
      {(!!role || date) && <View style={[styles.meta, styles.bottomMeta]}>
        {!!role && <View style={styles.item}><HubIcon name="person" size={15} color={c.ink} /><Text style={styles.text}>{role}</Text></View>}
        {date && <View style={styles.item}><HubIcon name="calendar" size={15} color={c.ink} /><Text style={styles.text}>{date}</Text></View>}
      </View>}
    </>} />;
}
const styles = StyleSheet.create({ footer: { flexGrow: 1 }, bottomMeta: { marginTop: 'auto' }, meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, item: { flexDirection: 'row', alignItems: 'center', gap: 6 }, text: { color: c.ink, fontSize: 11, lineHeight: 18 } });
