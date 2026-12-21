import { Check, QrCode, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import type { GroupMember } from '@/domain/entities';
import { validateScannerHandoff } from '@/domain/status/trekGroup';

function SheetHeader({
  title,
  subtitle,
  onClose,
  closeLabel,
}: {
  title: string;
  subtitle: string;
  onClose: () => void;
  closeLabel: string;
}) {
  const { palette, highContrast } = useAppTheme();
  const size = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;
  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      </View>
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
        style={({ pressed }) => [
          styles.close,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
          },
        ]}
      >
        <X size={22} color={palette.textPrimary} />
      </Pressable>
    </View>
  );
}

/** Phase 5 — add a hiker without the app mid-trek (they start Unverified). */
export function AddMemberSheet({
  busy,
  onClose,
  onAdd,
}: {
  busy: boolean;
  onClose: () => void;
  /** Resolves to an error message, or null when the hiker was added. */
  onAdd: (name: string) => Promise<string | null>;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const message = await onAdd(name);
    if (message) {
      setError(message);
    } else {
      onClose();
    }
  };

  return (
    <BottomSheetPanel
      accessibilityLabel="Add member"
      onDismiss={onClose}
      footer={
        <GlassButton
          label="Add to group"
          onPress={() => void submit()}
          disabled={!name.trim()}
          loading={busy}
        />
      }
    >
      <SheetHeader
        title="Add member"
        subtitle="For someone joining without the app. They show as Unverified until everyone is counted at a checkpoint."
        onClose={onClose}
        closeLabel="Close add member"
      />
      <GlassTextInput
        label="Hiker’s name"
        placeholder="e.g. Pema Lama"
        value={name}
        onChangeText={(t) => {
          setName(t);
          setError(null);
        }}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        error={error}
      />
    </BottomSheetPanel>
  );
}

/** Phase 5 — hand checkpoint scanning to another member who has the app. */
export function PassScannerSheet({
  members,
  scannerMemberId,
  busy,
  onClose,
  onPass,
}: {
  members: readonly GroupMember[];
  scannerMemberId: string | null;
  busy: boolean;
  onClose: () => void;
  onPass: (memberId: string) => void;
}) {
  const { palette, highContrast } = useAppTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const error = selected ? validateScannerHandoff(members, scannerMemberId, selected) : null;
  const current = members.find((m) => m.id === scannerMemberId);

  return (
    <BottomSheetPanel
      accessibilityLabel="Pass scanner role"
      onDismiss={onClose}
      footer={
        <GlassButton
          label="Pass scanner role"
          onPress={() => selected && onPass(selected)}
          disabled={!selected || !!error}
          loading={busy}
        />
      }
    >
      <SheetHeader
        title="Pass scanner role"
        subtitle={`${current?.name ?? 'The leader'} scans checkpoints now. Pick who scans next, for example if this phone is running low.`}
        onClose={onClose}
        closeLabel="Close pass scanner role"
      />
      <View style={styles.options} accessibilityRole="radiogroup">
        {members.map((m) => {
          const isCurrent = m.id === scannerMemberId;
          const active = m.id === selected;
          const disabled = isCurrent || !m.hasApp;
          return (
            <Pressable
              key={m.id}
              onPress={() => setSelected(m.id)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ checked: active, disabled }}
              accessibilityLabel={`${m.name}${isCurrent ? ', current scanner' : !m.hasApp ? ', no app' : ''}`}
              style={({ pressed }) => [
                styles.option,
                {
                  minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
                  borderColor: active ? palette.accentBorder : palette.borderSubtle,
                  backgroundColor: active
                    ? palette.accentSoft
                    : pressed
                      ? palette.surfaceElevated
                      : palette.surfaceGlass,
                  opacity: disabled ? 0.55 : 1,
                },
              ]}
            >
              {isCurrent ? (
                <QrCode size={20} color={palette.accent} />
              ) : active ? (
                <Check size={20} color={palette.accent} />
              ) : (
                <View style={[styles.radio, { borderColor: palette.borderStrong }]} />
              )}
              <Text style={[styles.optionName, { color: palette.textPrimary }]}>{m.name}</Text>
              <Text style={[styles.optionMeta, { color: palette.textSecondary }]}>
                {isCurrent ? 'Scanner now' : m.hasApp ? 'Has the app' : 'No app'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text style={[styles.error, { color: palette.danger }]}>{error}</Text>
      ) : null}
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  close: { alignItems: 'center', justifyContent: 'center' },
  error: { fontSize: 14, lineHeight: 20 },
  options: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: Radii.lg,
    paddingHorizontal: 16,
  },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2 },
  optionName: { flex: 1, fontSize: 17, fontWeight: '600' },
  optionMeta: { fontSize: 14 },
});
