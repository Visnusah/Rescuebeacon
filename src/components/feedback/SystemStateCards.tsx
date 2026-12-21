import { CloudOff, QrCode, RefreshCw } from 'lucide-react-native';
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { GlassCard } from '@/components/layout/GlassCard';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';

/**
 * Phase 6 — "System states" design: one look for offline / sync, rejected scans
 * and empty lists across every screen. Presentational only: copy comes from
 * `domain/status/systemStates.ts` (or the screen).
 */

function PillAction({
  label,
  onPress,
  variant,
  icon,
  disabled = false,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant: 'primary' | 'outline';
  icon?: ReactNode;
  disabled?: boolean;
  accessibilityHint?: string;
}) {
  const { palette, highContrast } = useAppTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.pill,
        {
          minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight,
          backgroundColor: primary
            ? pressed
              ? palette.accentPressed
              : palette.accent
            : pressed
              ? palette.surfaceElevated
              : palette.surfaceInput,
          borderColor: primary ? 'transparent' : palette.borderStrong,
          opacity: disabled ? 0.55 : 1,
        },
      ]}
    >
      {icon}
      <Text
        style={[styles.pillText, { color: primary ? palette.accentText : palette.textPrimary }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export interface SyncStatusCardProps {
  title: string;
  body: string;
  offline: boolean;
  /** e.g. "14% battery"; shown as a badge when set. */
  batteryBadge?: string | null;
  onRetry?: () => void;
  retrying?: boolean;
}

/** "Offline · 1 scan queued" card with an optional battery badge and Retry sync now. */
export function SyncStatusCard({
  title,
  body,
  offline,
  batteryBadge,
  onRetry,
  retrying = false,
}: SyncStatusCardProps) {
  const { palette } = useAppTheme();
  return (
    <GlassCard radius={Radii.xl} padding={20}>
      <View style={styles.headerRow} accessible accessibilityRole="summary">
        {offline ? (
          <CloudOff size={24} color={palette.accent} />
        ) : (
          <RefreshCw size={22} color={palette.accent} />
        )}
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
        {batteryBadge ? (
          <View style={[styles.badge, { backgroundColor: palette.surfaceElevated }]}>
            <Text style={[styles.badgeText, { color: palette.textSecondary }]}>{batteryBadge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.body, { color: palette.textSecondary }]}>{body}</Text>
      {onRetry ? (
        <View style={styles.actions}>
          <PillAction
            label={retrying ? 'Retrying…' : 'Retry sync now'}
            onPress={onRetry}
            variant="primary"
            disabled={retrying}
            accessibilityHint="Tries to send everything waiting on this phone"
          />
        </View>
      ) : null}
    </GlassCard>
  );
}

export interface ProblemCardProps {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

/** "QR code not recognised" style card: what went wrong and the way forward. */
export function ProblemCard({
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: ProblemCardProps) {
  const { palette } = useAppTheme();
  const hasPrimary = !!actionLabel && !!onAction;
  const hasSecondary = !!secondaryLabel && !!onSecondary;
  return (
    <GlassCard radius={Radii.xl} padding={20}>
      <View style={styles.headerRow} accessibilityRole="alert">
        <QrCode size={24} color={palette.accent} />
        <Text style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
      </View>
      <Text style={[styles.body, { color: palette.textSecondary }]}>{body}</Text>
      {hasPrimary || hasSecondary ? (
        <View style={styles.actions}>
          {hasPrimary ? (
            <PillAction label={actionLabel!} onPress={onAction!} variant="outline" />
          ) : null}
          {hasSecondary ? (
            <PillAction label={secondaryLabel!} onPress={onSecondary!} variant="outline" />
          ) : null}
        </View>
      ) : null}
    </GlassCard>
  );
}

export interface EmptyStateCardProps {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Dashed trail illustration + title + body + optional action ("No past treks yet"). */
export function EmptyStateCard({ title, body, actionLabel, onAction }: EmptyStateCardProps) {
  const { palette } = useAppTheme();
  return (
    <GlassCard radius={Radii.xl} padding={24}>
      <View style={styles.empty}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={180} height={44} viewBox="0 0 180 44">
            <Path
              d="M8 34 C 40 18, 70 14, 100 26 S 150 38, 170 12"
              stroke={palette.textMuted}
              strokeWidth={2.5}
              strokeDasharray="7 7"
              strokeLinecap="round"
              fill="none"
            />
            <Circle cx={8} cy={34} r={6} fill={palette.accent} />
            <Circle
              cx={170}
              cy={12}
              r={6}
              stroke={palette.textSecondary}
              strokeWidth={2.5}
              fill="none"
            />
            <Circle cx={170} cy={12} r={2} fill={palette.textSecondary} />
          </Svg>
        </View>
        <Text style={[styles.emptyTitle, { color: palette.textPrimary }]} accessibilityRole="header">
          {title}
        </Text>
        <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>{body}</Text>
        {actionLabel && onAction ? (
          <PillAction label={actionLabel} onPress={onAction} variant="outline" />
        ) : null}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flex: 1, fontSize: 19, fontWeight: '700', lineHeight: 25 },
  badge: { borderRadius: Radii.pill, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 14, fontWeight: '600' },
  body: { fontSize: 15.5, lineHeight: 22, marginTop: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: 22,
  },
  pillText: { fontSize: 16, fontWeight: '600' },
  empty: { alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 21, fontWeight: '700', textAlign: 'center', marginTop: 8 },
  emptyBody: { fontSize: 15.5, lineHeight: 22, textAlign: 'center', marginBottom: 6 },
});
