import { CheckCircle2, Clock, Eye, Siren } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EscalationColors, Radii } from '@/core/theme/tokens';
import type { EscalationLevel } from '@/domain/entities';

interface StatusPillProps {
  level: EscalationLevel;
  label?: string;
}

const STATUS_META: Record<
  EscalationLevel,
  { defaultLabel: string; bg: string; text: string; Icon: typeof CheckCircle2 }
> = {
  green: {
    defaultLabel: 'On schedule',
    bg: EscalationColors.green.solid,
    text: EscalationColors.green.text,
    Icon: CheckCircle2,
  },
  yellow: {
    defaultLabel: 'Late · In transit',
    bg: EscalationColors.yellow.solid,
    text: EscalationColors.yellow.text,
    Icon: Clock,
  },
  orange: {
    defaultLabel: 'Verifying',
    bg: EscalationColors.orange.solid,
    text: EscalationColors.orange.text,
    Icon: Eye,
  },
  red: {
    defaultLabel: 'SOS Active',
    bg: EscalationColors.red.solid,
    text: EscalationColors.red.text,
    Icon: Siren,
  },
};

export function StatusPill({ level, label }: StatusPillProps) {
  const meta = STATUS_META[level];
  const Icon = meta.Icon;

  return (
    <View style={[styles.pill, { backgroundColor: meta.bg }]}>
      <Icon size={14} color={meta.text} strokeWidth={2.3} />
      <Text style={[styles.text, { color: meta.text }]}>{label ?? meta.defaultLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  text: {
    fontSize: 13,
    fontWeight: '700',
  },
});
