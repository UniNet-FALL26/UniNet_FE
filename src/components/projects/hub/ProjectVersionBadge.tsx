import { StyleSheet, Text, View } from 'react-native';
import { versionLabel } from '@/utils/project-versions';
import { hubColors as c, HubIcon } from './ProjectHubUI';

export function ProjectVersionBadge({ version, legacy = false, showIcon = true }: { version?: number | null; legacy?: boolean; showIcon?: boolean }) {
  const label = versionLabel(version);
  if (!label && !legacy) return null;
  return <View style={styles.badge}>{showIcon && <HubIcon name="layers" size={14} color={c.primary} />}<Text style={styles.text}>{label ?? 'Chưa xác định phiên bản'}</Text></View>;
}
const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: c.blueWash },
  text: { color: c.primary, fontSize: 12, fontWeight: '700' },
});
