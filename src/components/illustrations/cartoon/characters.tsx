import React from 'react';
import { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Part, useCartoonInk, useStageScale } from './stage';

const TAU = Math.PI * 2;
const LINE = 2.4;

export type TrekkerPose = 'walk' | 'scan' | 'wave';

interface CharacterProps {
  /** Feet position on the stage grid. */
  x: number;
  y: number;
  /** 0 → 1 step cycle. */
  t: SharedValue<number>;
}

/** Closes the eyes for a moment once per cycle. */
function useBlink(t: SharedValue<number>) {
  return useAnimatedStyle(() => ({ transform: [{ scaleY: t.value > 0.93 ? 0.12 : 1 }] }));
}

/** The hiker: big head, blue jacket, tan pack. Faces right. About 140 units tall. */
export function Trekker({
  x,
  y,
  t,
  blink,
  pose,
}: CharacterProps & { blink: SharedValue<number>; pose: TrekkerPose }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const walking = pose === 'walk';
  const place = `translate(${x} ${y})`;
  const stroke = { stroke: c.line, strokeWidth: LINE, strokeLinejoin: 'round' as const };

  const bob = useAnimatedStyle(() => ({
    transform: [
      { translateY: (walking ? -Math.abs(Math.sin(t.value * TAU)) * 4 : Math.sin(t.value * TAU) * 1.2) * k },
    ],
  }));
  const frontLeg = useAnimatedStyle(() => ({
    transform: [{ rotate: `${walking ? Math.sin(t.value * TAU) * 27 : 0}deg` }],
  }));
  const backLeg = useAnimatedStyle(() => ({
    transform: [{ rotate: `${walking ? -Math.sin(t.value * TAU) * 27 : 0}deg` }],
  }));
  const arm = useAnimatedStyle(() => {
    const swing = Math.sin(t.value * TAU);
    const angle = pose === 'walk' ? -swing * 24 : pose === 'wave' ? swing * 16 : swing * 2;
    return { transform: [{ rotate: `${angle}deg` }] };
  });
  const lids = useBlink(blink);

  const leg = (dx: number) => (
    <G transform={place}>
      <Rect x={dx - 7.5} y={-42} width={15} height={36} rx={7} fill={c.trousers} {...stroke} />
      <Path d={`M ${dx - 8} -11 h 15 q 11 1 11 10 v 1 h -26 z`} fill={c.boots} {...stroke} />
    </G>
  );

  return (
    <>
      <Part pivot={[x - 8, y - 40]} style={backLeg}>
        {leg(-8)}
      </Part>
      <Part pivot={[x + 8, y - 40]} style={frontLeg}>
        {leg(8)}
      </Part>

      <Part style={bob}>
        <G transform={place}>
          {/* pack */}
          <Rect x={-41} y={-94} width={34} height={13} rx={6.5} fill={c.cream} {...stroke} />
          <Rect x={-40} y={-83} width={30} height={46} rx={11} fill={c.pack} {...stroke} />
          <Path d="M -38 -62 h 24" {...stroke} fill="none" />
          <Rect x={-34} y={-57} width={13} height={13} rx={3.5} fill={c.cream} {...stroke} />
          {/* jacket */}
          <Path
            d="M -21 -64 q 0 -18 21 -18 q 22 0 22 18 v 24 q 0 8 -8 8 h -27 q -8 0 -8 -8 z"
            fill={c.jacket}
            {...stroke}
          />
          <Path d="M 8 -80 v 47" stroke={c.jacketDark} strokeWidth={2.2} fill="none" />
          <Path d="M -12 -79 q -7 16 -2 34" stroke={c.pack} strokeWidth={5} fill="none" strokeLinecap="round" />
          {/* head */}
          <Circle cx={4} cy={-104} r={27} fill={c.skin} {...stroke} />
          <Path d="M -23 -106 q 1 16 8 22 q 5 -8 3 -20 z" fill={c.hair} />
          <Circle cx={-12} cy={-98} r={5.5} fill={c.skin} {...stroke} />
          <Ellipse cx={6} cy={-92} rx={4.6} ry={3} fill={c.blush} opacity={0.75} />
          <Ellipse cx={26} cy={-92} rx={3.6} ry={3} fill={c.blush} opacity={0.75} />
          <Path
            d={pose === 'wave' ? 'M 12 -91 q 5 9 10 0 z' : 'M 11 -91 q 5 5.5 10 0'}
            fill={pose === 'wave' ? c.line : 'none'}
            stroke={c.line}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* beanie */}
          <Circle cx={-2} cy={-137} r={7} fill={c.paper} {...stroke} />
          <Path d="M -23 -112 q 1 -23 26 -23 q 26 0 28 21 z" fill={c.jacketDark} {...stroke} />
          <Path
            d="M -23 -108 q 27 -9 55 -3"
            stroke={c.line}
            strokeWidth={12.5}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d="M -23 -108 q 27 -9 55 -3"
            stroke={c.paper}
            strokeWidth={8}
            strokeLinecap="round"
            fill="none"
          />
        </G>
      </Part>

      <Part pivot={[x + 14, y - 100]} style={lids}>
        <G transform={place}>
          <Ellipse cx={9} cy={-100} rx={3} ry={4} fill={c.line} />
          <Ellipse cx={22} cy={-100} rx={3} ry={4} fill={c.line} />
          <Circle cx={10} cy={-101.6} r={1.1} fill="#FFFFFF" />
          <Circle cx={23} cy={-101.6} r={1.1} fill="#FFFFFF" />
        </G>
      </Part>

      <Part pivot={[x - 2, y - 70]} style={arm}>
        <G transform={place}>
          {pose === 'walk' ? (
            <>
              <Path d="M -2 -69 L 0 -44" stroke={c.line} strokeWidth={16} strokeLinecap="round" />
              <Path d="M -2 -69 L 0 -46" stroke={c.jacket} strokeWidth={11.5} strokeLinecap="round" />
              <Circle cx={1} cy={-38} r={6} fill={c.skin} {...stroke} />
            </>
          ) : pose === 'scan' ? (
            <>
              <Path d="M -2 -68 L 28 -72" stroke={c.line} strokeWidth={16} strokeLinecap="round" />
              <Path d="M -2 -68 L 27 -72" stroke={c.jacket} strokeWidth={11.5} strokeLinecap="round" />
              <Rect x={36} y={-94} width={19} height={34} rx={4.5} fill={c.line} />
              <Rect x={39} y={-90} width={13} height={26} rx={2} fill={c.paper} />
              <Path d="M 41.5 -78 l 3 3.5 l 5.5 -7" stroke={c.jacketDark} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <Circle cx={37} cy={-72} r={6} fill={c.skin} {...stroke} />
            </>
          ) : (
            <>
              <Path d="M -2 -68 L -34 -98" stroke={c.line} strokeWidth={16} strokeLinecap="round" />
              <Path d="M -2 -68 L -33 -97" stroke={c.jacket} strokeWidth={11.5} strokeLinecap="round" />
              <Circle cx={-40} cy={-104} r={7} fill={c.skin} {...stroke} />
            </>
          )}
        </G>
      </Part>
    </>
  );
}

/** The yak: shaggy, slow, carries the load. Faces right. About 100 units tall. */
export function Yak({
  x,
  y,
  t,
  blink,
  walking,
  load = 'packs',
}: CharacterProps & { blink: SharedValue<number>; walking: boolean; load?: 'packs' | 'none' }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const place = `translate(${x} ${y})`;
  const stroke = { stroke: c.line, strokeWidth: LINE, strokeLinejoin: 'round' as const };

  const bob = useAnimatedStyle(() => ({
    transform: [
      { translateY: (walking ? -Math.abs(Math.sin(t.value * TAU + 0.6)) * 2.6 : Math.sin(t.value * TAU) * 1) * k },
    ],
  }));
  const pairA = useAnimatedStyle(() => ({
    transform: [{ translateX: walking ? Math.sin(t.value * TAU) * 5 * k : 0 }],
  }));
  const pairB = useAnimatedStyle(() => ({
    transform: [{ translateX: walking ? -Math.sin(t.value * TAU) * 5 * k : 0 }],
  }));
  const nod = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.sin(t.value * TAU + 1) * (walking ? 3 : 1.5)}deg` }],
  }));
  const tail = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.sin(t.value * TAU) * 12}deg` }],
  }));
  const lids = useBlink(blink);

  const legs = (xs: readonly number[]) => (
    <G transform={place}>
      {xs.map((dx) => (
        <G key={dx}>
          <Rect x={dx - 6} y={-28} width={12} height={26} rx={4} fill={c.woolDark} {...stroke} />
          <Rect x={dx - 7} y={-7} width={14} height={7} rx={2.5} fill={c.boots} {...stroke} />
        </G>
      ))}
    </G>
  );

  return (
    <>
      <Part pivot={[x - 50, y - 62]} style={tail}>
        <G transform={place}>
          <Path d="M -49 -62 q -13 8 -11 26 q 1 9 7 11 q 7 -3 6 -13 q -1 -12 3 -20 z" fill={c.woolDark} {...stroke} />
        </G>
      </Part>
      <Part style={pairA}>{legs([-36, 20])}</Part>
      <Part style={pairB}>{legs([-20, 34])}</Part>

      <Part style={bob}>
        <G transform={place}>
          <Path
            d="M -54 -50 q 2 -24 26 -25 q 14 -1 24 -3 q 14 -8 30 2 q 18 8 20 30 q 1 14 -2 24
               q -5 7 -10 -1 q -5 9 -11 0 q -5 9 -11 0 q -6 9 -12 0 q -5 9 -11 0 q -6 9 -12 0
               q -5 9 -11 0 q -6 8 -11 0 q -6 4 -8 -3 q -2 -12 -1 -24 z"
            fill={c.wool}
            {...stroke}
          />
          <Path d="M -44 -40 v 9 M -30 -36 v 9 M 30 -36 v 9 M 40 -44 v 9" stroke={c.woolDark} strokeWidth={2.4} strokeLinecap="round" />
          {load === 'packs' ? (
            <>
              <Path d="M -33 -76 h 40 v 34 q -5 6 -10 0 q -5 6 -10 0 q -5 6 -10 0 q -5 6 -10 0 z" fill={c.jacket} {...stroke} />
              <Path d="M -33 -58 h 40" stroke={c.paper} strokeWidth={4} />
              <Rect x={-31} y={-96} width={36} height={21} rx={7} fill={c.pack} {...stroke} />
              <Path d="M -21 -96 v 21 M -5 -96 v 21" {...stroke} />
              <Rect x={-26} y={-107} width={26} height={12} rx={6} fill={c.cream} {...stroke} />
            </>
          ) : null}
        </G>
      </Part>

      <Part pivot={[x + 38, y - 58]} style={nod}>
        <G transform={place}>
          {/* horns */}
          <Path d="M 43 -76 q -15 -3 -13 -19 q 6 9 17 9 z" fill={c.cream} {...stroke} />
          <Path d="M 63 -76 q 15 -3 13 -19 q -6 9 -17 9 z" fill={c.cream} {...stroke} />
          {/* ears */}
          <Path d="M 36 -68 q -12 -2 -14 7 q 8 5 15 0 z" fill={c.woolDark} {...stroke} />
          <Path d="M 70 -68 q 12 -2 14 7 q -8 5 -15 0 z" fill={c.woolDark} {...stroke} />
          <Path d="M 34 -66 q 0 -18 19 -18 q 19 0 19 18 v 14 q 0 19 -19 19 q -19 0 -19 -19 z" fill={c.wool} {...stroke} />
          <Rect x={37} y={-52} width={32} height={21} rx={10} fill={c.cream} {...stroke} />
          <Ellipse cx={47} cy={-44} rx={2.2} ry={2.8} fill={c.line} />
          <Ellipse cx={59} cy={-44} rx={2.2} ry={2.8} fill={c.line} />
          <Path d="M 48 -36.5 q 5 3.5 10 0" stroke={c.line} strokeWidth={2} fill="none" strokeLinecap="round" />
          {/* forelock */}
          <Path d="M 38 -80 q 15 -11 30 0 q -2 13 -8 10 q -2 7 -7 5 q -5 3 -7 -5 q -7 2 -8 -10 z" fill={c.woolDark} {...stroke} />
          {/* bell */}
          <Path d="M 41 -30 q 12 8 24 0" stroke={c.jacketDark} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Path d="M 47 -26 h 12 l 2 10 h -16 z" fill={c.pack} {...stroke} />
        </G>
      </Part>
      <Part pivot={[x + 53, y - 58]} style={lids}>
        <G transform={place}>
          <Ellipse cx={44} cy={-59} rx={3.2} ry={4.2} fill={c.line} />
          <Ellipse cx={62} cy={-59} rx={3.2} ry={4.2} fill={c.line} />
          <Circle cx={45.2} cy={-60.8} r={1.2} fill="#FFFFFF" />
          <Circle cx={63.2} cy={-60.8} r={1.2} fill="#FFFFFF" />
        </G>
      </Part>
    </>
  );
}
