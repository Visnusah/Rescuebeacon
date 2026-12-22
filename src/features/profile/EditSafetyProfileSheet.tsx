import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { TouchTargets } from '@/core/theme/tokens';
import type { SafetyProfile } from '@/domain/entities';
import {
  BLOOD_TYPE_OPTIONS,
  formatBloodType,
  MEDICAL_NOTES_MAX,
  safetyProfileToEditInput,
  validateSafetyProfileEdit,
  type SafetyProfileEditErrors,
  type SafetyProfileEditInput,
} from '@/domain/validators/profile.validators';

interface EditSafetyProfileSheetProps {
  profile: SafetyProfile | null;
  busy: boolean;
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSave: (input: SafetyProfileEditInput) => Promise<string | null>;
}

/** Phase 6 — Profile → Safety profile → Edit. */
export function EditSafetyProfileSheet({
  profile,
  busy,
  onClose,
  onSave,
}: EditSafetyProfileSheetProps) {
  const { palette, highContrast } = useAppTheme();
  const [form, setForm] = useState<SafetyProfileEditInput>(() =>
    safetyProfileToEditInput(profile)
  );
  const [errors, setErrors] = useState<SafetyProfileEditErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const closeSize = highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight;

  const update = (patch: Partial<SafetyProfileEditInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
    setSaveError(null);
  };

  const save = async () => {
    const found = validateSafetyProfileEdit(form);
    if (found) {
      setErrors(found);
      return;
    }
    const message = await onSave(form);
    if (message) setSaveError(message);
    else onClose();
  };

  return (
    <BottomSheetPanel
      accessibilityLabel="Edit safety profile"
      onDismiss={onClose}
      footer={
        <>
          <GlassButton label="Save safety profile" onPress={() => void save()} loading={busy} />
          {saveError ? (
            <Text style={[styles.error, { color: palette.danger }]} accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
        </>
      }
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: palette.textPrimary }]} accessibilityRole="header">
            Safety profile
          </Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Shared with coordinators only if your group raises an SOS or goes overdue.
          </Text>
        </View>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close without saving"
          style={({ pressed }) => [
            styles.close,
            {
              width: closeSize,
              height: closeSize,
              borderRadius: closeSize / 2,
              backgroundColor: pressed ? palette.surfaceElevated : palette.surfaceInput,
            },
          ]}
        >
          <X size={22} color={palette.textPrimary} />
        </Pressable>
      </View>

      <GlassTextInput
        label="Emergency contact (name & relation)"
        placeholder="e.g. Sita Khadka (Mother)"
        value={form.emergencyContactName}
        onChangeText={(t) => update({ emergencyContactName: t })}
        autoCapitalize="words"
        error={errors.emergencyContactName}
      />
      <GlassTextInput
        label="Emergency contact phone"
        placeholder="+977 98…"
        value={form.emergencyContactPhone}
        onChangeText={(t) => update({ emergencyContactPhone: t })}
        keyboardType="phone-pad"
        error={errors.emergencyContactPhone}
      />

      <Text style={[styles.label, { color: palette.textSecondary }]}>Blood type</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Blood type">
        {BLOOD_TYPE_OPTIONS.map((bt) => (
          <SelectableChip
            key={bt}
            columns={3}
            label={formatBloodType(bt)}
            selected={form.bloodType === bt}
            onPress={() => update({ bloodType: form.bloodType === bt ? null : bt })}
          />
        ))}
      </View>
      {errors.bloodType ? (
        <Text style={[styles.error, { color: palette.danger }]}>{errors.bloodType}</Text>
      ) : null}

      <GlassTextInput
        label="Medical notes"
        placeholder="Allergies, medication, conditions"
        value={form.medicalNotes}
        onChangeText={(t) => update({ medicalNotes: t })}
        multiline
        maxLength={MEDICAL_NOTES_MAX + 20}
        error={errors.medicalNotes}
      />
      <Text style={[styles.counter, { color: palette.textMuted }]}>
        {form.medicalNotes.trim().length}/{MEDICAL_NOTES_MAX}
      </Text>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: 15, lineHeight: 21, marginTop: 4 },
  close: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: 14, lineHeight: 20 },
  counter: { fontSize: 12.5, textAlign: 'right', marginTop: -6 },
});
