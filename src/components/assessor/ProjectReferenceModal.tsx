import { useState } from 'react';
import { SymbolView } from 'expo-symbols';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AssignmentDetail } from '@/services/assessor.service';
import { colors } from '@/constants/colors';
import { AssignmentHistory, ProjectInformation } from './AssignmentDetailContent';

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

});

