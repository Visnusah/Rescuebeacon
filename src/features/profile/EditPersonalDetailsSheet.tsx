import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { SelectableChip } from '@/components/inputs/SelectableChip';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import type { SafetyProfile } from '@/domain/entities';
import {
  BLOOD_TYPE_OPTIONS,
  formatBloodType,
  MEDICAL_NOTES_MAX,
  toPersonalDetailsInput,
  validatePersonalDetails,
  type FieldErrors,
  type PersonalDetailsInput,
} from '@/domain/validators/profile.validators';
import { SheetHeader } from './SheetHeader';

interface EditPersonalDetailsSheetProps {
  profile: SafetyProfile | null;
  busy: boolean;
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSave: (input: PersonalDetailsInput) => Promise<string | null>;
}

/** Profile → Your details → Edit. The email has its own sheet because it needs verifying. */
export function EditPersonalDetailsSheet({
  profile,
  busy,
  onClose,
  onSave,
}: EditPersonalDetailsSheetProps) {
  const { palette } = useAppTheme();
  const [form, setForm] = useState<PersonalDetailsInput>(() => toPersonalDetailsInput(profile));
  const [errors, setErrors] = useState<FieldErrors<PersonalDetailsInput>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const update = (patch: Partial<PersonalDetailsInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
    setSaveError(null);
  };

  const save = async () => {
    const found = validatePersonalDetails(form);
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
      accessibilityLabel="Edit your details"
      onDismiss={onClose}
      footer={
        <>
          <GlassButton label="Save details" onPress={() => void save()} loading={busy} />
          {saveError ? (
            <Text style={[styles.error, { color: palette.danger }]} accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
        </>
      }
    >
      <SheetHeader
        title="Your details"
        subtitle="Shared with coordinators only if your group raises an SOS or goes overdue."
        onClose={onClose}
      />

      <GlassTextInput
        label="Contact number"
        placeholder="Your mobile number"
        value={form.phone}
        onChangeText={(t) => update({ phone: t })}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        error={errors.phone}
      />

      <Text style={[styles.label, { color: palette.textSecondary }]}>Blood group</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Blood group">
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
  label: { fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: 14, lineHeight: 20 },
  counter: { fontSize: 12.5, textAlign: 'right', marginTop: -6 },
});
