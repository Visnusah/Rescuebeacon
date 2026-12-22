import React, { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Radii } from '@/core/theme/tokens';
import { STAGE_H, STAGE_W, useCartoonInk } from './stage';

/**
 * Rounded panel that fills the free height. The scene keeps its proportions, covers the
 * width, and extends its own sky and ground on tall phones.
 */
export function ScenePanel({ children }: { children: (width: number) => ReactNode }) {
  const c = useCartoonInk();
  const [box, setBox] = useState({ w: 0, h: 0 });
  // Never crop more than a sliver of the sides, or the characters lose their edges.
  const width = Math.min(box.w * 1.12, Math.max(box.w, (box.h / STAGE_H) * STAGE_W));
  // Spare height is split between sky above and trail below.
  const lift = Math.max(0, box.h - (width / STAGE_W) * STAGE_H) * 0.38;

  return (
    <View
      style={[styles.panel, { backgroundColor: c.panel }]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }}
    >
      {box.w > 0 ? (
        <>
          <View style={[styles.trail, { height: lift + 8, backgroundColor: c.ground }]} />
          <View style={[styles.scene, { width, left: (box.w - width) / 2, bottom: lift }]}>
            {children(width)}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, minHeight: 200, borderRadius: Radii.xl, overflow: 'hidden' },
  scene: { position: 'absolute' },
  trail: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
