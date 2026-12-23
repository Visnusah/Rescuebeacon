import { Camera, Images, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { safeHaptics } from '@/core/platform/haptics';
import { safePhotoPicker, type PhotoSource } from '@/core/platform/photoPicker';
import { useAppTheme } from '@/core/theme/ThemeContext';
import type { AvatarPhoto } from '@/domain/entities';

interface ProfilePhotoSheetProps {
  hasPhoto: boolean;
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSave: (photo: AvatarPhoto | null) => Promise<string | null>;
}

/** Profile → photo. The only place the profile picture can be changed. */
export function ProfilePhotoSheet({ hasPhoto, onClose, onSave }: ProfilePhotoSheetProps) {
  const { palette } = useAppTheme();
  const [busy, setBusy] = useState<PhotoSource | 'remove' | null>(null);
  const [problem, setProblem] = useState<{ title: string; settings: boolean } | null>(null);

  const save = async (photo: AvatarPhoto | null) => {
    const message = await onSave(photo);
    setBusy(null);
    if (message) {
      void safeHaptics.error();
      setProblem({ title: message, settings: false });
      return;
    }
    void safeHaptics.success();
    onClose();
  };

  const pick = async (source: PhotoSource) => {
    setProblem(null);
    setBusy(source);
    const picked = await safePhotoPicker.pickAvatar(source);
    if (picked.status === 'picked') {
      await save({ base64: picked.base64 });
      return;
    }
    setBusy(null);
    if (picked.status === 'denied') {
      setProblem({
        title:
          source === 'camera'
            ? 'Camera access is off. Allow it in Settings to take a photo.'
            : 'Photo access is off. Allow it in Settings to choose a photo.',
        settings: true,
      });
    } else if (picked.status === 'failed') {
      setProblem({ title: 'That photo couldn’t be opened. Try another one.', settings: false });
    }
  };

  return (
    <BottomSheetPanel accessibilityLabel="Profile photo" onDismiss={busy ? undefined : onClose}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
          Profile photo
        </Text>
        <Text style={[styles.body, { color: palette.textSecondary }]}>
          A clear photo of your face helps rescuers recognise you.
        </Text>
      </View>

      {problem ? (
        <DemoNoticeBanner
          tone="error"
          title={problem.title}
          actionLabel={problem.settings ? 'Settings' : undefined}
          onAction={
            problem.settings ? () => void Linking.openSettings().catch(() => {}) : undefined
          }
        />
      ) : null}

      <View style={styles.actions}>
        <GlassButton
          label="Choose from library"
          onPress={() => void pick('library')}
          loading={busy === 'library'}
          disabled={busy !== null}
          leftIcon={<Images size={20} color={palette.accentText} />}
        />
        {safePhotoPicker.cameraSupported() ? (
          <GlassButton
            label="Take a photo"
            variant="secondary"
            onPress={() => void pick('camera')}
            loading={busy === 'camera'}
            disabled={busy !== null}
            leftIcon={<Camera size={20} color={palette.textPrimary} />}
          />
        ) : null}
        {hasPhoto ? (
          <GlassButton
            label="Remove photo"
            variant="ghost"
            onPress={() => {
              setProblem(null);
              setBusy('remove');
              void save(null);
            }}
            loading={busy === 'remove'}
            disabled={busy !== null}
            leftIcon={<Trash2 size={18} color={palette.textSecondary} />}
          />
        ) : null}
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.4 },
  body: { fontSize: 16, lineHeight: 22 },
  actions: { gap: 10 },
});
