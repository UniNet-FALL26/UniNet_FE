import { useHistoricalPortfolio } from './PortfolioSnapshotContext';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import type { PortfolioProject, ProfileTheme } from '@/types/portfolio';
import { HubModal } from '@/components/projects/hub/ProjectHubUI';
import { PortfolioProjectCard } from './PortfolioProjectCard';
import { isVerifiedProject } from './PortfolioProjectDetails';
import { useProfileEditing } from './ProfileEditContext';

function columnsForWidth(width: number) {
  return width >= 810 ? 3 : width >= 540 ? 2 : 1;
}

function cardWidth(width: number): DimensionValue {
  if (!width) return '100%';
  const columns = columnsForWidth(width);
  return Math.max(0, Math.floor((width - (columns - 1) * 12) / columns));
}

function rowHasVerifiedProject(projects: PortfolioProject[], index: number, columns: number) {
  if (columns <= 1) return false;
  const rowStart = Math.floor(index / columns) * columns;
  return projects.slice(rowStart, rowStart + columns).some(isVerifiedProject);
}

export function ProfileProjectsGallery({ projects, theme, thumbnail, width = 0, cardTestID, heading }: {
  projects: PortfolioProject[]; theme: ProfileTheme; thumbnail?: boolean; width?: number; cardTestID?: string;
  heading: (action: ReactNode) => ReactNode;
}) {
  const editing = useProfileEditing();
  const historical = useHistoricalPortfolio();
  const [open, setOpen] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(width);
  const [modalWidth, setModalWidth] = useState(0);
  const previewColumns = columnsForWidth(previewWidth);
  const modalColumns = columnsForWidth(modalWidth);
  const displayed = editing || historical ? projects : projects.filter(project => !project.projectId || isVerifiedProject(project));
  const visibleProjects = editing ? displayed : displayed.slice(0, 3);
  const remaining = displayed.length - visibleProjects.length;
  const close = () => setOpen(false);
  const label = `Xem thêm (+${remaining})`;
  const action = remaining > 0 ? thumbnail
    ? <Text style={[s.moreText, { color: theme.accentStrong }]}>{label}</Text>
    : <Pressable testID="profile-projects-more" accessibilityRole="button" accessibilityLabel={label} onPress={() => setOpen(true)} style={({ pressed }) => [s.more, pressed && { opacity: 0.65 }]}><Text style={[s.moreText, { color: theme.accentStrong }]}>{label}</Text></Pressable>
    : null;
  if (!editing && !displayed.length) return null;
  return <View testID="profile-projects-section">
    {heading(action)}
    <View testID="profile-projects-preview" onLayout={event => setPreviewWidth(event.nativeEvent.layout.width)} style={s.grid}>
      {visibleProjects.map((project, index) => <PortfolioProjectCard key={`${project.projectId ?? project.title}-${index}`} project={project} width={cardWidth(previewWidth)} theme={theme} thumbnail={thumbnail} testID={cardTestID ?? 'profile-project-card'} reserveVerificationSpace={rowHasVerifiedProject(visibleProjects, index, previewColumns)} />)}
    </View>
    {open && <HubModal compact maxWidth={1040} title={`Tất cả dự án (${displayed.length})`} onClose={close} contentContainerStyle={{ backgroundColor: theme.page }}>
      <View testID="profile-projects-all" onLayout={event => setModalWidth(event.nativeEvent.layout.width)} style={s.grid}>
        {displayed.map((project, index) => <PortfolioProjectCard key={`${project.projectId ?? project.title}-${index}`} project={project} width={cardWidth(modalWidth)} theme={theme} onNavigate={close} testID="profile-project-modal-card" reserveVerificationSpace={rowHasVerifiedProject(displayed, index, modalColumns)} />)}
      </View>
    </HubModal>}
  </View>;
}

const s = StyleSheet.create({
  grid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  more: { minHeight: 36, justifyContent: 'center', paddingVertical: 6 },
  moreText: { fontSize: 12, lineHeight: 20, fontWeight: '600' },
});
