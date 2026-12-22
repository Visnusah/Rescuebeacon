import React from 'react';
import { View } from 'react-native';
import Svg, { Polyline, Rect } from 'react-native-svg';

interface ElevationSparklineProps {
  /** Normalized 0..1 elevation values in checkpoint order */
  profile: readonly number[];
  color: string;
  height?: number;
}

/** Route-card elevation profile line (Phase 2 — Choose Route). */
export function ElevationSparkline({ profile, color, height = 56 }: ElevationSparklineProps) {
  const width = 300;
  const pad = 6;
  if (profile.length < 2) {
    return <View style={{ height }} />;
  }
  const step = (width - pad * 2) / (profile.length - 1);
  const points = profile
    .map((v, i) => {
      const x = pad + i * step;
      const y = pad + (1 - Math.min(1, Math.max(0, v))) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <Polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </Svg>
  );
}

const FINDERS: readonly (readonly [number, number])[] = [
  [0, 0],
  [6, 0],
  [0, 6],
];

const DATA_CELLS: readonly (readonly [number, number])[] = [
  [4, 0], [4, 2], [3, 3], [5, 3], [7, 3], [8, 4], [4, 5], [6, 6], [8, 6], [7, 7], [4, 7], [6, 8], [8, 8],
];

/** Decorative QR glyph used inside the scanner frame & the group-code tile. */
export function QrGlyph({ size = 64, color }: { size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 9 9">
      {FINDERS.map(([x, y]) => (
        <React.Fragment key={`f-${x}-${y}`}>
          <Rect x={x + 0.25} y={y + 0.25} width={2.5} height={2.5} fill="none" stroke={color} strokeWidth={0.5} />
          <Rect x={x + 1} y={y + 1} width={1} height={1} fill={color} />
        </React.Fragment>
      ))}
      {DATA_CELLS.map(([x, y]) => (
        <Rect key={`d-${x}-${y}`} x={x} y={y} width={0.9} height={0.9} fill={color} />
      ))}
    </Svg>
  );
}
