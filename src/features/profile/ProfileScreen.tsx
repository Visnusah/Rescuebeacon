import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Camera, CircleCheck, Layers, LogOut, RotateCcw } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassCard } from '@/components/layout/GlassCard';
import { SheetSlot } from '@/components/layout/SheetHost';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets, type ThemeMode } from '@/core/theme/tokens';
import { memberInitials } from '@/domain/status/trekGroup';
import {
  formatBloodType,
  profileSubtitle,
  type SafetyProfileEdit,
} from '@/domain/validators/profile.validators';
import { useAuthStore } from '@/state/useAuthStore';
import { useTrekStore } from '@/state/useTrekStore';
import { ChangeEmailSheet } from './ChangeEmailSheet';
import { EditEmergencyContactSheet } from './EditEmergencyContactSheet';
import { EditPersonalDetailsSheet } from './EditPersonalDetailsSheet';
import { ProfilePhotoSheet } from './ProfilePhotoSheet';

const MODE_OPTIONS: readonly { id: ThemeMode; label: string }[] = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'system', label: 'Auto' },
];

type OpenSheet = 'personal' | 'email' | 'contact' | 'photo';

/** Phase 6 — Profile & Settings. */
export function ProfileScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const user = useAuthStore((s) => s.user);
  const isAuthBusy = useAuthStore((s) => s.isBusy);
  const signOut = useAuthStore((s) => s.signOut);
  const replayOnboarding = useAuthStore((s) => s.replayOnboarding);
  const updateSafetyProfile = useAuthStore((s) => s.updateSafetyProfile);
  const activeTrek = useTrekStore((s) => s.activeTrek);
  const resetTrekStore = useTrekStore((s) => s.reset);
  const updateAvatar = useAuthStore((s) => s.updateAvatar);
  const canChangeEmail = useAuthStore((s) => s.canChangeEmail);
  const pendingEmail = useAuthStore((s) => s.pendingEmailChange?.newEmail ?? null);
  const [sheet, setSheet] = useState<OpenSheet | null>(null);
  /** null until known, so a Google account never flashes a Change button. */
  const [emailEditable, setEmailEditable] = useState<boolean | null>(null);
  const userId = user?.id;

  useEffect(() => {
    let current = true;
    void canChangeEmail().then((editable) => {
      if (current) setEmailEditable(editable);
    });
    return () => {
      current = false;
    };
  }, [canChangeEmail, userId]);

  const closeSheet = () => setSheet(null);

  const saveProfile = async (edit: SafetyProfileEdit) => {
    const message = await updateSafetyProfile(edit);
    if (!message) void safeHaptics.success();
    return message;
  };

  const doSignOut = async () => {
    await signOut();
    resetTrekStore();
    router.replace('/(auth)/login');
  };

  const confirmSignOut = () => {
    if (!activeTrek) {
      void doSignOut();
      return;
    }
    Alert.alert(
      'Sign out during a trek?',
      'Your active trek stays saved on this phone, but nothing is scanned or sent until you sign back in.',
      [
        { text: 'Stay signed in', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => void doSignOut() },
      ]
    );
  };

  const handleReplayOnboarding = async () => {
    await replayOnboarding();
    await signOut();
    resetTrekStore();
    router.replace('/(auth)/onboarding');
  };

  const profile = user?.safetyProfile ?? null;
  const contact = profile?.emergencyContact;

  return (
    <>
      <TabScreenScaffold title="Profile">
        <SafeWidget name="ProfileHeader">
          <View style={styles.identity}>
            <Pressable
              onPress={() => {
                void safeHaptics.tap();
                setSheet('photo');
              }}
              accessibilityRole="button"
              accessibilityLabel={user?.avatarUrl ? 'Change profile photo' : 'Add profile photo'}
              style={({ pressed }) => (pressed ? styles.pressed : null)}
            >
              <View style={[styles.avatar, { backgroundColor: palette.surfaceElevated }]}>
                {user?.avatarUrl ? (
                  <Image
                    source={user.avatarUrl}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={150}
                  />
                ) : (
                  <Text style={[styles.avatarText, { color: palette.textPrimary }]}>
                    {memberInitials(user?.fullName ?? '')}
                  </Text>
                )}
              </View>
              <View
                style={[
                  styles.cameraBadge,
                  { backgroundColor: palette.accent, borderColor: palette.canvas },
                ]}
              >
                <Camera size={14} color={palette.accentText} strokeWidth={2.4} />
              </View>
            </Pressable>
            <View style={styles.flex} accessible>
              <Text style={[styles.name, { color: palette.textPrimary }]} numberOfLines={1}>
                {user?.fullName ?? 'Traveler'}
              </Text>
              <Text style={[styles.sub, { color: palette.textSecondary }]} numberOfLines={1}>
                {user ? profileSubtitle(user, activeTrek) : 'Signed in'}
              </Text>
            </View>
          </View>
        </SafeWidget>

        <SafeWidget name="PersonalDetailsCard">
          <GlassCard radius={Radii.xl} padding={22}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                Your details
              </Text>
              <SmallPill
                label="Edit"
                hint="Edit your details"
                onPress={() => setSheet('personal')}
              />
            </View>
            <View style={styles.emailRow}>
              <View style={styles.flex}>
                <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>Email</Text>
                <Text style={[styles.emailStatus, { color: palette.textMuted }]}>
                  {pendingEmail
                    ? 'Waiting for you to open the link'
                    : `${user?.emailVerified ? 'Verified' : 'Not verified'}${
                        emailEditable === false ? ' · from your Google account' : ''
                      }`}
                </Text>
              </View>
              {emailEditable ? (
                <SmallPill
                  label={pendingEmail ? 'Finish' : 'Change'}
                  hint={pendingEmail ? 'Finish changing your email' : 'Change your email'}
                  onPress={() => setSheet('email')}
                />
              ) : null}
            </View>
            <Text style={[styles.emailValue, { color: palette.textPrimary }]}>
              {user?.email ?? 'Not set'}
            </Text>
            <InfoRow label="Contact number" value={profile?.phone || 'Not set'} />
            <InfoRow label="Blood group" value={formatBloodType(profile?.bloodType)} />
            <InfoRow label="Medical notes" value={profile?.medicalNotes ?? 'None'} />
          </GlassCard>
        </SafeWidget>

        <SafeWidget name="EmergencyContactCard">
          <GlassCard radius={Radii.xl} padding={22}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>
                Emergency contact
              </Text>
              <SmallPill
                label={contact?.phone ? 'Edit' : 'Add'}
                hint={`${contact?.phone ? 'Edit' : 'Add'} emergency contact`}
                onPress={() => setSheet('contact')}
              />
            </View>
            <InfoRow label="Name" value={contact?.nameAndRelation || 'Not set'} first />
            <InfoRow label="Mobile number" value={contact?.phone || 'Not set'} />
            <InfoRow label="Email" value={contact?.email || 'Not set'} />
          </GlassCard>
        </SafeWidget>

        <SafeWidget name="DisplayTrailMode">
          <DisplaySettingsCard />
        </SafeWidget>

        <SafeWidget name="OfflineRouteData">
          <GlassCard radius={Radii.xl} padding={22}>
            <View style={styles.cacheRow} accessible>
              <View style={styles.flex}>
                <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>
                  Offline route data
                </Text>
                <Text style={[styles.rowSub, { color: palette.textSecondary }]}>
                  {activeTrek
                    ? `${activeTrek.route.name} · saved on this phone`
                    : 'Demo routes & base stations · saved on this phone'}
                </Text>
              </View>
              <CircleCheck size={28} color={palette.accent} />
            </View>
          </GlassCard>
        </SafeWidget>

        <GlassButton
          label="Sign out"
          variant="secondary"
          onPress={confirmSignOut}
          leftIcon={<LogOut size={20} color={palette.textPrimary} />}
        />

        <View style={styles.devTools}>
          <Text style={[styles.devLabel, { color: palette.textMuted }]}>Demo tools</Text>
          <GlassButton
            label="Component kit"
            variant="ghost"
            onPress={() => router.push('/component-kit')}
            leftIcon={<Layers size={18} color={palette.textSecondary} />}
          />
          <GlassButton
            label="Replay splash & onboarding"
            variant="ghost"
            onPress={() => void handleReplayOnboarding()}
            leftIcon={<RotateCcw size={18} color={palette.textSecondary} />}
          />
        </View>
      </TabScreenScaffold>

      <SheetSlot>
        {sheet === 'personal' ? (
          <SafeWidget name="EditPersonalDetailsSheet">
            <EditPersonalDetailsSheet
              profile={profile}
              busy={isAuthBusy}
              onClose={closeSheet}
              onSave={(input) => saveProfile({ section: 'personal', input })}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
      <SheetSlot>
        {sheet === 'contact' ? (
          <SafeWidget name="EditEmergencyContactSheet">
            <EditEmergencyContactSheet
              profile={profile}
              busy={isAuthBusy}
              onClose={closeSheet}
              onSave={(input) => saveProfile({ section: 'contact', input })}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
      <SheetSlot>
        {sheet === 'email' && user ? (
          <SafeWidget name="ChangeEmailSheet">
            <ChangeEmailSheet currentEmail={user.email} onClose={closeSheet} />
          </SafeWidget>
        ) : null}
      </SheetSlot>
      <SheetSlot>
        {sheet === 'photo' ? (
          <SafeWidget name="ProfilePhotoSheet">
            <ProfilePhotoSheet
              hasPhoto={Boolean(user?.avatarUrl)}
              onClose={closeSheet}
              onSave={updateAvatar}
            />
          </SafeWidget>
        ) : null}
      </SheetSlot>
    </>
  );
}

function DisplaySettingsCard() {
  const {
    palette,
    mode,
    setMode,
    highContrast,
    setHighContrast,
    reduceMotionSetting,
    systemReduceMotion,
    setReduceMotion,
  } = useAppTheme();

  return (
    <GlassCard radius={Radii.xl} padding={22}>
      <Text style={[styles.cardTitle, { color: palette.textPrimary }]}>Display & trail mode</Text>

      <View
        style={[styles.segment, { backgroundColor: palette.surfaceInput }]}
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
      >
        {MODE_OPTIONS.map((opt) => {
          const active = mode === opt.id;
          return (
            <Pressable
              key={opt.id}
              onPress={() => {
                void safeHaptics.tap();
                setMode(opt.id);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={opt.id === 'system' ? 'Auto, follow the phone' : opt.label}
              style={[
                styles.segmentItem,
                {
                  minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
                  backgroundColor: active ? palette.accent : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: active ? palette.accentText : palette.textSecondary },
                ]}
              >
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SwitchRow
        title="Glove & high-contrast"
        subtitle="Larger targets, crisp borders"
        value={highContrast}
        onChange={setHighContrast}
      />
      <SwitchRow
        title="Reduce motion"
        subtitle={
          systemReduceMotion ? 'On in your phone’s settings' : 'Pause animations and slides'
        }
        value={reduceMotionSetting || systemReduceMotion}
        onChange={setReduceMotion}
        disabled={systemReduceMotion}
      />
    </GlassCard>
  );
}

function SwitchRow({
  title,
  subtitle,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const { palette, highContrast } = useAppTheme();
  return (
    <View
      style={[
        styles.switchRow,
        { minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight },
      ]}
    >
      <View style={styles.flex}>
        <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: palette.textSecondary }]}>{subtitle}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          void safeHaptics.tap();
          onChange(v);
        }}
        disabled={disabled}
        accessibilityLabel={title}
        accessibilityHint={subtitle}
        trackColor={{ false: palette.borderStrong, true: palette.accent }}
        thumbColor={value ? palette.accentText : '#FFFFFF'}
        ios_backgroundColor={palette.borderStrong}
      />
    </View>
  );
}

function SmallPill({
  label,
  hint,
  onPress,
}: {
  label: string;
  /** Full action, read by screen readers. */
  hint: string;
  onPress: () => void;
}) {
  const { palette, highContrast } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={hint}
      style={({ pressed }) => [
        styles.smallPill,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
        },
      ]}
    >
      <Text style={[styles.smallPillText, { color: palette.accent }]}>{label}</Text>
    </Pressable>
  );
}

function InfoRow({ label, value, first = false }: { label: string; value: string; first?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View
      style={[
        styles.infoRow,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.borderSubtle },
      ]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: palette.textPrimary }]}>{value}</Text>
    </View>
  );
}

const AVATAR = 76;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: -6 },
  pressed: { opacity: 0.75 },
  cameraBadge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 28, fontWeight: '700' },
  name: { fontSize: 28, fontWeight: '700', letterSpacing: -0.4 },
  sub: { fontSize: 16, marginTop: 2 },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardTitle: { fontSize: 22, fontWeight: '700', marginBottom: 6 },
  smallPill: {
    borderRadius: Radii.pill,
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallPillText: { fontSize: 16, fontWeight: '600' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  infoLabel: { fontSize: 16 },
  emailRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  emailValue: { fontSize: 16, fontWeight: '500', marginTop: 8, marginBottom: 14 },
  emailStatus: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  infoValue: { fontSize: 16, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  segment: {
    flexDirection: 'row',
    borderRadius: Radii.pill,
    padding: 5,
    gap: 4,
    marginTop: 10,
    marginBottom: 8,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
  },
  segmentText: { fontSize: 17, fontWeight: '600' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  rowTitle: { fontSize: 17, fontWeight: '500' },
  rowSub: { fontSize: 15, marginTop: 3, lineHeight: 20 },
  cacheRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  devTools: { gap: 6, marginTop: 8 },
  devLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    textAlign: 'center',
  },
});
