import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AssignmentDetail } from '@/services/assessor.service';
import { colors } from '@/constants/colors';
import { AssignmentHistory, DetailSection, ProjectInformation, openEvidence } from './AssignmentDetailContent';

/** Quick-reference bottom sheet (mobile) or side panel (desktop) for reviewing project details while authoring a report. */
export function ProjectReferenceModal({
  visible,
  data,
  onClose,
}: {
  visible: boolean;
  data: AssignmentDetail;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const narrow = width < 700;
  const [linkError, setLinkError] = useState('');
  const external = data.project.externalDetails;
  const links = [
    external?.repositoryUrl ? { label: 'Mã nguồn (Repository)', url: external.repositoryUrl } : null,
    external?.demoUrl ? { label: 'Sản phẩm minh họa (Demo)', url: external.demoUrl } : null,
  ].filter((item): item is { label: string; url: string } => item !== null);

  const handleClose = () => {
    setLinkError('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType={Platform.OS === 'web' ? 'none' : narrow ? 'slide' : 'fade'}
      onRequestClose={handleClose}
    >
      <View style={[styles.overlay, narrow ? styles.overlayMobile : styles.overlayDesktop]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Đóng nền hồ sơ dự án"
          onPress={handleClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          role="dialog"
          aria-modal
          accessibilityViewIsModal
          accessibilityLabel="Xem nhanh hồ sơ dự án"
          style={[
            styles.panel,
            narrow
              ? [styles.sheetMobile, { paddingBottom: Math.max(insets.bottom, 12) }]
              : styles.panelDesktop,
          ]}
        >
          {narrow && (
            <View style={styles.handleRow}>
              <View style={styles.handlePill} />
            </View>
          )}
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>ĐỐI CHIẾU NHANH</Text>
              <Text role="heading" aria-level={2} numberOfLines={2} style={styles.title}>
                {data.project.title || 'Hồ sơ dự án'}
              </Text>
            </View>
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Đóng hồ sơ dự án"
              onPress={handleClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={18}
                tintColor={colors.textSecondary}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {!!linkError && (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {linkError}
              </Text>
            )}
            {!!links.length && (
              <DetailSection title="Liên kết & tài liệu đính kèm">
                {links.map(item => (
                  <Pressable
                    key={item.label}
                    accessibilityRole="link"
                    onPress={() => {
                      setLinkError('');
                      void openEvidence(item.url, setLinkError);
                    }}
                    style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
                  >
                    <SymbolView
                      name={{ ios: 'link', android: 'link', web: 'link' }}
                      size={16}
                      tintColor={colors.primary}
                    />
                    <View style={styles.linkCopy}>
                      <Text style={styles.linkLabel}>{item.label}</Text>
                      <Text numberOfLines={1} style={styles.linkUrl}>
                        {item.url}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </DetailSection>
            )}
            {!!external?.features?.length && (
              <DetailSection title="Tính năng chính được khai báo">
                {external.features.map((feature, idx) => (
                  <View key={`${idx}-${feature}`} style={styles.featureRow}>
                    <Text style={styles.featureBullet}>•</Text>
                    <Text style={styles.featureText}>{feature}</Text>
                  </View>
                ))}
              </DetailSection>
            )}
            <ProjectInformation data={data} onLinkError={setLinkError} />
            <AssignmentHistory data={data} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(16, 40, 75, 0.42)',
  },
  overlayMobile: {
    justifyContent: 'flex-end',
  },
  overlayDesktop: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  panel: {
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  sheetMobile: {
    width: '100%',
    maxHeight: '88%',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  panelDesktop: {
    width: '100%',
    maxWidth: 520,
    height: '100%',
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 2,
    backgroundColor: colors.surface,
  },
  handlePill: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.primary,
  },
  title: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.72,
  },
  body: {
    padding: 14,
    gap: 12,
    paddingBottom: 24,
  },
  errorText: {
    color: colors.error,
    fontSize: 12,
    lineHeight: 18,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#FAFCFF',
  },
  linkCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  linkLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  linkUrl: {
    fontSize: 11,
    color: colors.primary,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  featureBullet: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.primary,
    fontWeight: '700',
  },
  featureText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 19,
    color: colors.textPrimary,
  },
});

