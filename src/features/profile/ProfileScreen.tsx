import { useRouter } from 'expo-router';
import { Layers, LogOut, Moon, RotateCcw, ShieldCheck, Sun } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';
import { ALTITUDE_EXPERIENCE_OPTIONS } from '@/domain/entities';
import { PhasePreviewCard } from '@/features/shell/PreviewTabScreens';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';

/**
 * Profile tab (Phase 6 preview). Hosts the Phase 1 account controls that previously
 * lived on the temporary authenticated home screen.
 */
export function ProfileScreen() {
  const router = useRouter();
  const { palette, resolvedMode, setMode, highContrast, setHighContrast } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const replayOnboarding = useAuthStore((s) => s.replayOnboarding);
  const resetTrekStore = useTrekStore((s) => s.reset);

  const altitudeLabel =
    ALTITUDE_EXPERIENCE_OPTIONS.find((opt) => opt.id === user?.safetyProfile?.altitudeExperience)
      ?.label ?? 'Not set';

  const handleSignOut = async () => {
    await signOut();
    resetTrekStore();
    router.replace('/(auth)/login');
  };

  const handleReplayOnboarding = async () => {
    await replayOnboarding();
    await signOut();
    resetTrekStore();
    router.replace('/(auth)/onboarding');
  };

  return (
    <TabScreenScaffold
      eyebrow={user?.email ?? 'Signed in'}
      title="Profile"
      rightAccessory={
        <Pressable
          onPress={() => {
            void safeHaptics.tap();
            setMode(resolvedMode === 'dark' ? 'light' : 'dark');
          }}
          accessibilityRole="button"
          accessibilityLabel="Toggle dark or light theme"
          style={[
            styles.themeButton,
            { backgroundColor: palette.surfaceGlass, borderColor: palette.borderSubtle },
          ]}
        >
          {resolvedMode === 'dark' ? (
            <Sun size={18} color={palette.textPrimary} />
          ) : (
            <Moon size={18} color={palette.textPrimary} />
          )}
        </Pressable>
      }
    >
      <SafeWidget name="SafetyProfileSummary">
        <GlassCard padding={20}>
          <View style={styles.sectionHeader}>
            <ShieldCheck size={18} color={palette.accent} />
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              Safety profile
            </Text>
          </View>
          <MetaRow label="Traveler" value={user?.fullName ?? '—'} />
          <MetaRow label="Phone" value={user?.safetyProfile?.phone ?? 'Not set'} />
          <MetaRow
            label="Emergency contact"
            value={user?.safetyProfile?.emergencyContact.nameAndRelation ?? 'Not set'}
          />
          <MetaRow label="Altitude experience" value={altitudeLabel} />
          <MetaRow
            label="Ward log sharing"
            value={user?.privacyConsent?.shareCheckpointLogsWithWard ? 'Enabled' : 'Off'}
          />
        </GlassCard>
      </SafeWidget>

      <SafeWidget name="TrailAccessibilityControls">
        <GlassCard padding={18}>
          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={[styles.switchTitle, { color: palette.textPrimary }]}>
                Glove & high-contrast targets
              </Text>
              <Text style={[styles.switchSub, { color: palette.textSecondary }]}>
                Enlarges buttons to 60pt and sharpens glass borders
              </Text>
            </View>
            <Switch
              value={highContrast}
              onValueChange={setHighContrast}
              trackColor={{ false: palette.borderStrong, true: palette.accent }}
            />
          </View>
        </GlassCard>
      </SafeWidget>

      <View style={styles.buttons}>
        <GlassButton
          label="Phase 0 component kit"
          variant="secondary"
          onPress={() => router.push('/component-kit')}
          leftIcon={<Layers size={17} color={palette.textPrimary} />}
        />
        <GlassButton
          label="Replay splash & onboarding"
          variant="secondary"
          onPress={handleReplayOnboarding}
          leftIcon={<RotateCcw size={17} color={palette.textPrimary} />}
        />
        <GlassButton
          label="Sign out"
          variant="secondary"
          onPress={handleSignOut}
          leftIcon={<LogOut size={17} color={palette.textPrimary} />}
        />
      </View>

      <SafeWidget name="ProfilePhasePreview">
        <PhasePreviewCard
          phase={6}
          title="Profile & settings"
          body="Edit your safety profile, manage consent, and tune offline & battery behaviour."
          bullets={['Editable medical notes & blood type', 'Consent history', 'Offline & error states']}
        />
      </SafeWidget>
    </TabScreenScaffold>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.metaRow, { borderBottomColor: palette.borderSubtle }]}>
      <Text style={[styles.metaLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.metaValue, { color: palette.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  themeButton: {
    width: TouchTargets.iconButton,
    height: TouchTargets.iconButton,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  metaLabel: {
    fontSize: 13,
  },
  metaValue: {
    fontSize: 13.5,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 3,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  switchSub: {
    fontSize: 12.5,
    lineHeight: 17,
  },
  buttons: {
    gap: 10,
  },
});
