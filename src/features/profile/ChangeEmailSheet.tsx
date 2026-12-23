import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { GlassButton } from '@/components/inputs/GlassButton';
import { GlassTextInput } from '@/components/inputs/GlassTextInput';
import { BottomSheetPanel } from '@/components/layout/BottomSheetPanel';
import { APP_CONFIG } from '@/core/config/env';
import { safeHaptics } from '@/core/platform/haptics';
import {
  validateEmailChange,
  type EmailChangeInput,
  type FieldErrors,
} from '@/domain/validators/profile.validators';
import { useCountdown } from '@/features/auth/hooks/useCountdown';
import { useAuthStore } from '@/state/useAuthStore';
import { SheetHeader } from './SheetHeader';

/**
 * Profile → Email → Change. Step 1 sends a verification link to the new address; step 2 waits for
 * it to be opened. The pending change lives in the store, so closing the sheet to open the mail
 * app doesn't lose it.
 */
export function ChangeEmailSheet({
  currentEmail,
  onClose,
}: {
  currentEmail: string;
  onClose: () => void;
}) {
  const busy = useAuthStore((s) => s.isBusy);
  const pending = useAuthStore((s) => s.pendingEmailChange);
  const requestEmailChange = useAuthStore((s) => s.requestEmailChange);
  const confirmEmailChange = useAuthStore((s) => s.confirmEmailChange);
  const cancelEmailChange = useAuthStore((s) => s.cancelEmailChange);
  // The password is never stored, so a reopened sheet has to ask for it again.
  const [reopened] = useState(pending !== null);
  const [form, setForm] = useState<EmailChangeInput>({ newEmail: '', password: '' });
  const [errors, setErrors] = useState<FieldErrors<EmailChangeInput>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const cooldown = useCountdown(APP_CONFIG.otp.resendCooldownSeconds);

  const update = (patch: Partial<EmailChangeInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setErrors({});
    setProblem(null);
  };

  const send = async (newEmail: string) => {
    const input = { ...form, newEmail };
    const found = validateEmailChange(input, currentEmail);
    if (found) {
      setErrors(found);
      return;
    }
    setProblem(null);
    const message = await requestEmailChange(input);
    if (message) {
      void safeHaptics.error();
      setProblem(message);
      return;
    }
    void safeHaptics.success();
    cooldown.reset();
  };

  const confirm = async () => {
    setProblem(null);
    const message = await confirmEmailChange(form.password);
    if (message) {
      void safeHaptics.warning();
      setProblem(message);
      return;
    }
    void safeHaptics.success();
    onClose();
  };

  const passwordField = (
    <GlassTextInput
      label="Your RescueBeacon password"
      placeholder="Password"
      value={form.password}
      onChangeText={(t) => update({ password: t })}
      isPassword
      autoCapitalize="none"
      textContentType="password"
      error={errors.password}
    />
  );

  if (pending) {
    return (
      <BottomSheetPanel
        accessibilityLabel="Verify your new email"
        onDismiss={onClose}
        footer={
          <GlassButton
            label="I’ve opened the link"
            onPress={() => void confirm()}
            loading={busy}
          />
        }
      >
        <SheetHeader
          title="Check your inbox"
          subtitle={`We sent a verification link to ${pending.newEmail}. Your email changes once you open it.`}
          onClose={onClose}
          closeLabel="Close"
        />
        {pending.simulated ? (
          <DemoNoticeBanner
            tone="info"
            title="Demo mode: no email is sent"
            subtitle="Tap “I’ve opened the link” to finish."
          />
        ) : null}
        {problem ? <DemoNoticeBanner tone="error" title={problem} /> : null}
        {reopened && !pending.simulated ? passwordField : null}
        <View style={styles.actions}>
          <GlassButton
            label={cooldown.isReady ? 'Resend link' : `Resend link in ${cooldown.formatted}`}
            variant="secondary"
            onPress={() => void send(pending.newEmail)}
            disabled={!cooldown.isReady || busy}
          />
          <GlassButton
            label="Use a different email"
            variant="ghost"
            onPress={() => {
              setProblem(null);
              cancelEmailChange();
            }}
            disabled={busy}
          />
        </View>
      </BottomSheetPanel>
    );
  }

  return (
    <BottomSheetPanel
      accessibilityLabel="Change email"
      onDismiss={onClose}
      footer={
        <GlassButton
          label="Send verification link"
          onPress={() => void send(form.newEmail)}
          loading={busy}
        />
      }
    >
      <SheetHeader
        title="Change email"
        subtitle={`Now ${currentEmail}. We’ll send a link to the new address, and nothing changes until you open it.`}
        onClose={onClose}
      />
      {problem ? <DemoNoticeBanner tone="error" title={problem} /> : null}
      <GlassTextInput
        label="New email"
        placeholder="name@example.com"
        value={form.newEmail}
        onChangeText={(t) => update({ newEmail: t })}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        error={errors.newEmail}
      />
      {passwordField}
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  actions: { gap: 6 },
});
