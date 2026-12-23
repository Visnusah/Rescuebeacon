import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { useAppTheme } from '@/core/theme/ThemeContext';
import type { SafetyProfile } from '@/domain/entities';
import {
  toEmergencyContactInput,
  validateEmergencyContact,
  type EmergencyContactInput,
  type FieldErrors,
} from '@/domain/validators/profile.validators';
import { SheetHeader } from './SheetHeader';

interface EditEmergencyContactSheetProps {
  profile: SafetyProfile | null;
  busy: boolean;
  onClose: () => void;
  /** Resolves to an error message, or null once saved. */
  onSave: (input: EmergencyContactInput) => Promise<string | null>;
}

/** Profile → Emergency contact → Edit. */
export function EditEmergencyContactSheet({
  profile,
  busy,
  onClose,
  onSave,
}: EditEmergencyContactSheetProps) {
  const { palette } = useAppTheme();
  const [form, setForm] = useState<EmergencyContactInput>(() => toEmergencyContactInput(profile));
  const [errors, setErrors] = useState<FieldErrors<EmergencyContactInput>>({});
  const [saveError, setSaveError] = useState<string | null>(null);

  const update = (patch: Partial<EmergencyContactInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
    setSaveError(null);
  };

  const save = async () => {
    const found = validateEmergencyContact(form, profile?.emergencyContact.phone ?? '');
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
      accessibilityLabel="Edit emergency contact"
      onDismiss={onClose}
      footer={
        <>
          <GlassButton label="Save contact" onPress={() => void save()} loading={busy} />
          {saveError ? (
            <Text style={[styles.error, { color: palette.danger }]} accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
        </>
      }
    >
      <SheetHeader
        title="Emergency contact"
        subtitle="The person coordinators call if you need help. Pick someone who isn’t on the trek."
        onClose={onClose}
      />
      <GlassTextInput
        label="Name and relation"
        placeholder="Sita Khadka (Mother)"
        value={form.name}
        onChangeText={(t) => update({ name: t })}
        autoCapitalize="words"
        error={errors.name}
      />
      <GlassTextInput
        label="Mobile number"
        placeholder="10-digit mobile number"
        value={form.phone}
        onChangeText={(t) => update({ phone: t })}
        keyboardType="phone-pad"
        error={errors.phone}
      />
      <GlassTextInput
        label="Email"
        placeholder="name@example.com"
        value={form.email}
        onChangeText={(t) => update({ email: t })}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={errors.email}
      />
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 14, lineHeight: 20 },
});
