import { Radio } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppTheme } from '@/core/theme/ThemeContext';

interface BeaconBadgeProps {
  size?: number;
}

export function BeaconBadge({ size = 56 }: BeaconBadgeProps) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.outer,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: palette.accentSoft,
          borderColor: palette.borderSubtle,
        },
      ]}
    >
      <View
        style={[
          styles.inner,
          {
            width: size * 0.72,
            height: size * 0.72,
            borderRadius: (size * 0.72) / 2,
            backgroundColor: palette.surfaceElevated,
            borderColor: palette.borderSubtle,
          },
        ]}
      >
        <Radio size={size * 0.36} color={palette.accent} strokeWidth={2.2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  inner: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
