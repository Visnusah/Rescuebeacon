import React from 'react';
import { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Trekker, Yak } from './characters';
import { Part, Stage, STAGE_W, useCartoonInk, useLoop, useStageScale } from './stage';

const TAU = Math.PI * 2;

export interface SceneProps {
  /** Rendered width in points; height follows the 320 × 300 grid. */
  width: number;
  /** False while the scene is off screen. */
  playing?: boolean;
}

// ─── Shared scenery ─────────────────────────────────────────────────────────

function Sky({ t }: { t: SharedValue<number> }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: Math.sin(t.value * TAU) * 14 * k }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: -Math.sin(t.value * TAU) * 9 * k }] }));
  const cloud = (x: number, y: number, s: number) => (
    <Path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M 0 0 q -12 0 -12 -10 q 0 -10 11 -10 q 4 -13 18 -13 q 14 0 17 13 q 13 -1 13 10 q 0 10 -12 10 z"
      fill={c.cloud}
    />
  );
  return (
    <>
      <Part>
        <Circle cx={252} cy={56} r={22} fill={c.orb} />
        {c.night ? (
          <>
            <Circle cx={262} cy={49} r={19} fill={c.panel} />
            {[[40, 40], [96, 24], [150, 52], [196, 26], [292, 98], [24, 96]].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill={c.orb} opacity={0.8} />
            ))}
          </>
        ) : null}
      </Part>
      <Part style={near}>{cloud(46, 72, 1)}</Part>
      <Part style={far}>{cloud(196, 96, 0.7)}</Part>
    </>
  );
}

/** One range, drawn twice side by side so it can scroll without a seam. */
function Range({ t, near }: { t?: SharedValue<number>; near: boolean }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const scroll = useAnimatedStyle(() => ({
    transform: [{ translateX: t ? -t.value * STAGE_W * k : 0 }],
  }));
  const range = near ? (
    <>
      <Path d="M 0 236 L 44 176 L 78 212 L 132 146 L 182 214 L 226 172 L 272 218 L 320 236 V 300 H 0 Z" fill={c.nearHill} />
      <Path d="M 132 146 L 151 172 L 141 168 L 133 177 L 124 167 L 114 168 Z" fill={c.snow} />
    </>
  ) : (
    <>
      <Path d="M 0 220 L 30 178 L 92 96 L 128 146 L 158 120 L 214 190 L 254 138 L 320 220 V 300 H 0 Z" fill={c.farHill} />
      <Path d="M 92 96 L 113 125 L 102 121 L 93 134 L 82 121 L 72 122 Z" fill={c.snow} />
      <Path d="M 254 138 L 270 158 L 261 156 L 253 164 L 246 156 L 240 156 Z" fill={c.snow} />
    </>
  );
  return (
    <>
      <Part style={scroll}>{range}</Part>
      {t ? <Part shift={1} style={scroll}>{range}</Part> : null}
    </>
  );
}

function Ground({ y = 256 }: { y?: number }) {
  const c = useCartoonInk();
  return (
    <Part>
      <Rect x={0} y={y} width={320} height={300 - y} fill={c.ground} />
      <Path d={`M 0 ${y} H 320`} stroke={c.groundLine} strokeWidth={2.4} />
    </Part>
  );
}

// ─── Login: walking the trail with the yak ──────────────────────────────────

const FLAGS = ['#6F93E8', '#FFFFFF', '#E2857C', '#8DBB92', '#EBCB7C'] as const;

export function TrailWalkScene({ width, playing = true }: SceneProps) {
  return (
    <Stage width={width}>
      <TrailWalk playing={playing} />
    </Stage>
  );
}

function TrailWalk({ playing }: { playing: boolean }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const drift = useLoop(16_000, playing);
  const far = useLoop(60_000, playing);
  const near = useLoop(26_000, playing);
  const path = useLoop(5_600, playing);
  const step = useLoop(950, playing, 0.12);
  const yakStep = useLoop(1_250, playing, 0.1);
  const blink = useLoop(3_600, playing);
  const breeze = useLoop(3_200, playing);

  const stones = useAnimatedStyle(() => ({ transform: [{ translateX: -path.value * STAGE_W * k }] }));
  const sway = useAnimatedStyle(() => ({
    transform: [{ translateY: Math.sin(breeze.value * TAU) * 2 * k }, { rotate: `${Math.sin(breeze.value * TAU) * 0.9}deg` }],
  }));

  const pebbles = [0, 80, 160, 240].map((x) => (
    <Path
      key={x}
      d={`M ${x + 14} 274 h 20 M ${x + 52} 288 h 11`}
      stroke={c.groundLine}
      strokeWidth={2.4}
      strokeLinecap="round"
      opacity={0.45}
    />
  ));

  return (
    <>
      <Sky t={drift} />
      <Range t={far} near={false} />
      <Range t={near} near />
      <Part pivot={[160, 8]} style={sway}>
        <Path d="M -10 14 Q 160 62 330 10" stroke={c.groundLine} strokeWidth={1.8} fill="none" />
        {Array.from({ length: 11 }).map((_, i) => {
          const x = 14 + i * 29;
          const u = (x + 10) / 340;
          const y = 14 * (1 - u) ** 2 + 2 * u * (1 - u) * 62 + 10 * u * u;
          return (
            <Path
              key={x}
              d={`M ${x - 9} ${y - 1} h 18 v 17 l -4.5 -3 l -4.5 3 l -4.5 -3 l -4.5 3 z`}
              fill={FLAGS[i % FLAGS.length]}
              stroke={c.line}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          );
        })}
      </Part>
      <Ground />
      <Part style={stones}>{pebbles}</Part>
      <Part shift={1} style={stones}>{pebbles}</Part>
      <Yak x={92} y={258} t={yakStep} blink={blink} walking />
      <Trekker x={226} y={260} t={step} blink={blink} pose="walk" />
    </>
  );
}

// ─── Onboarding 1: scan at every checkpoint ─────────────────────────────────

const QR_CELLS: readonly (readonly [number, number])[] = [
  [3, 0], [3, 2], [0, 3], [2, 3], [4, 3], [6, 3], [3, 4], [5, 4], [3, 6], [4, 5], [6, 5], [5, 6],
];

export function ScanScene({ width, playing = true }: SceneProps) {
  return (
    <Stage width={width}>
      <Scan playing={playing} />
    </Stage>
  );
}

function Scan({ playing }: { playing: boolean }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const drift = useLoop(16_000, playing);
  const idle = useLoop(2_600, playing);
  const blink = useLoop(3_600, playing);
  /** 0 – 0.55 scanning, then the tick pops and holds. */
  const cycle = useLoop(3_800, playing, 0.8);

  const beam = useAnimatedStyle(() => {
    const p = cycle.value / 0.55;
    return {
      opacity: p < 1 ? 1 : 0,
      transform: [{ translateY: -Math.cos(Math.min(1, p) * TAU) * 24 * k }],
    };
  });
  const tick = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (cycle.value - 0.55) / 0.09));
    const out = cycle.value > 0.95 ? (1 - cycle.value) / 0.05 : 1;
    // Slight overshoot, so it lands with a bounce.
    return { opacity: p * out, transform: [{ scale: p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - (p - 0.7) * 0.5 }] };
  });

  const cell = 7.4;
  const qx = 214;
  const qy = 126;
  const finder = (fx: number, fy: number) => (
    <G key={`${fx}-${fy}`}>
      <Rect x={qx + fx * cell + 1.4} y={qy + fy * cell + 1.4} width={cell * 3 - 5} height={cell * 3 - 5} rx={3} fill="none" stroke={c.line} strokeWidth={3} />
      <Rect x={qx + fx * cell + 7} y={qy + fy * cell + 7} width={cell} height={cell} rx={1.5} fill={c.line} />
    </G>
  );

  return (
    <>
      <Sky t={drift} />
      <Range near={false} />
      <Range near />
      <Ground />
      <Part>
        <Rect x={234} y={186} width={11} height={72} rx={3} fill={c.pack} stroke={c.line} strokeWidth={2.4} />
        <Ellipse cx={240} cy={259} rx={24} ry={6} fill={c.nearHill} stroke={c.line} strokeWidth={2.4} />
        <Rect x={198} y={110} width={84} height={84} rx={14} fill={c.paper} stroke={c.line} strokeWidth={2.8} />
        {finder(0, 0)}
        {finder(4, 0)}
        {finder(0, 4)}
        {QR_CELLS.map(([x, y]) => (
          <Rect key={`${x}-${y}`} x={qx + x * cell} y={qy + y * cell} width={cell - 1} height={cell - 1} rx={1.4} fill={c.line} />
        ))}
      </Part>
      <Part style={beam}>
        <Path d="M 156 178 L 206 142 H 274 V 160 H 206 Z" fill={c.jacket} opacity={0.18} />
        <Path d="M 204 151 H 276" stroke={c.jacket} strokeWidth={4} strokeLinecap="round" />
      </Part>
      <Trekker x={96} y={260} t={idle} blink={blink} pose="scan" />
      <Part pivot={[280, 112]} style={tick}>
        <Circle cx={280} cy={112} r={18} fill={c.jacket} stroke={c.line} strokeWidth={2.6} />
        <Path d="M 271.5 112.5 l 6 6.5 l 11 -13" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Part>
    </>
  );
}

// ─── Onboarding 2: messages wait for signal ─────────────────────────────────

export function OfflineScene({ width, playing = true }: SceneProps) {
  return (
    <Stage width={width}>
      <Offline playing={playing} />
    </Stage>
  );
}

const SIGNAL_BACK_AT = 0.48;

function Envelope({ index, cycle }: { index: number; cycle: SharedValue<number> }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const fly = useAnimatedStyle(() => {
    const t = cycle.value;
    // Drop onto the pile one by one, wait, then fly to the mast once signal is back.
    const drop = Math.min(1, Math.max(0, (t - 0.04 - index * 0.1) / 0.09));
    const go = Math.min(1, Math.max(0, (t - SIGNAL_BACK_AT - 0.05 - index * 0.1) / 0.2));
    const ease = go * go * (3 - 2 * go);
    return {
      opacity: Math.min(1, drop * 3) * (go > 0.8 ? (1 - go) * 5 : 1),
      transform: [
        { translateX: ease * 132 * k },
        { translateY: (-(1 - drop) * 34 - Math.sin(ease * Math.PI * 0.62) * 62) * k },
        { rotate: `${ease * 14}deg` },
        { scale: 1 - ease * 0.45 },
      ],
    };
  });
  const top = 156 - index * 15;
  return (
    <Part pivot={[106, top + 12]} style={fly}>
      <G transform={`translate(${index % 2 ? 4 : -2} 0)`}>
        <Rect x={86} y={top} width={40} height={26} rx={5} fill={c.paper} stroke={c.line} strokeWidth={2.4} />
        <Path d={`M 88 ${top + 3} L 106 ${top + 16} L 124 ${top + 3}`} fill="none" stroke={c.line} strokeWidth={2.4} strokeLinejoin="round" />
      </G>
    </Part>
  );
}

function Offline({ playing }: { playing: boolean }) {
  const c = useCartoonInk();
  const drift = useLoop(16_000, playing);
  const idle = useLoop(2_800, playing);
  const blink = useLoop(3_600, playing);
  const cycle = useLoop(6_400, playing, 0.4);

  const slash = useAnimatedStyle(() => ({
    opacity: cycle.value < SIGNAL_BACK_AT || cycle.value > 0.97 ? 1 : 0,
  }));
  const waves = useAnimatedStyle(() => {
    const on = cycle.value >= SIGNAL_BACK_AT && cycle.value <= 0.97;
    return { opacity: on ? 0.6 + Math.sin((cycle.value - SIGNAL_BACK_AT) * TAU * 7) * 0.4 : 0 };
  });

  return (
    <>
      <Sky t={drift} />
      <Range near={false} />
      <Range near />
      <Ground />
      {/* mast */}
      <Part>
        <Path d="M 236 258 L 252 134 L 268 258 M 240 226 H 264 M 243 200 H 261 M 246 174 H 258 M 240 226 L 261 200 M 264 226 L 243 200 M 243 200 L 258 174" stroke={c.groundLine} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Circle cx={252} cy={130} r={7} fill={c.jacket} stroke={c.line} strokeWidth={2.4} />
      </Part>
      <Part style={waves}>
        <Path d="M 238 118 a 18 18 0 0 0 0 24 M 266 118 a 18 18 0 0 1 0 24 M 228 109 a 31 31 0 0 0 0 42 M 276 109 a 31 31 0 0 1 0 42" stroke={c.jacket} strokeWidth={4} fill="none" strokeLinecap="round" />
      </Part>
      <Part style={slash}>
        <Circle cx={280} cy={112} r={15} fill={c.paper} stroke={c.line} strokeWidth={2.6} />
        <Path d="M 274 106 l 12 12 M 286 106 l -12 12" stroke={c.line} strokeWidth={3.2} strokeLinecap="round" />
      </Part>
      <Yak x={118} y={260} t={idle} blink={blink} walking={false} load="none" />
      <Envelope index={0} cycle={cycle} />
      <Envelope index={1} cycle={cycle} />
      <Envelope index={2} cycle={cycle} />
    </>
  );
}

// ─── Onboarding 3: the search starts on the right stretch ───────────────────

export function RescueScene({ width, playing = true }: SceneProps) {
  return (
    <Stage width={width}>
      <Rescue playing={playing} />
    </Stage>
  );
}

function Pin({ x, y, filled }: { x: number; y: number; filled: boolean }) {
  const c = useCartoonInk();
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path d="M 0 0 q -14 -15 -14 -25 a 14 14 0 0 1 28 0 q 0 10 -14 25 z" fill={filled ? c.jacket : c.paper} stroke={c.line} strokeWidth={2.6} strokeLinejoin="round" />
      <Circle cx={0} cy={-25} r={5} fill={filled ? c.paper : c.line} />
    </G>
  );
}

function Rescue({ playing }: { playing: boolean }) {
  const c = useCartoonInk();
  const k = useStageScale();
  const drift = useLoop(16_000, playing);
  const hover = useLoop(4_200, playing, 0.1);
  const rotor = useLoop(260, playing, 0);
  const wave = useLoop(1_100, playing, 0.2);
  const blink = useLoop(3_600, playing);
  const ping = useLoop(2_000, playing, 0.3);

  const fly = useAnimatedStyle(() => ({
    transform: [
      { translateX: (Math.sin(hover.value * TAU) * 12 - 16) * k },
      { translateY: Math.sin(hover.value * TAU * 2) * 4 * k },
      { rotate: `${Math.cos(hover.value * TAU) * 3}deg` },
    ],
  }));
  // Same path as the helicopter; two styles can't each own `transform`.
  const blade = useAnimatedStyle(() => ({
    transform: [
      { translateX: (Math.sin(hover.value * TAU) * 12 - 16) * k },
      { translateY: Math.sin(hover.value * TAU * 2) * 4 * k },
      { rotate: `${Math.cos(hover.value * TAU) * 3}deg` },
      { scaleX: 0.35 + Math.abs(Math.cos(rotor.value * TAU)) * 0.65 },
    ],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: 0.35 + Math.sin(ping.value * TAU) * 0.2 }));
  const stroke = { stroke: c.line, strokeWidth: 2.4, strokeLinejoin: 'round' as const };

  return (
    <>
      <Sky t={drift} />
      <Range near={false} />
      <Range near />
      <Ground y={262} />
      <Part>
        <Path d="M 18 284 Q 60 276 84 274" stroke={c.groundLine} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" fill="none" />
        <Path d="M 252 274 Q 284 276 304 284" stroke={c.groundLine} strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" fill="none" />
      </Part>
      <Part style={glow}>
        <Path d="M 84 275 Q 168 266 252 275" stroke={c.jacket} strokeWidth={16} strokeLinecap="round" fill="none" />
      </Part>
      <Part>
        <Path d="M 84 275 Q 168 266 252 275" stroke={c.jacket} strokeWidth={5} strokeLinecap="round" fill="none" />
        <Pin x={62} y={276} filled />
        <Pin x={270} y={276} filled={false} />
      </Part>

      <Part pivot={[206, 50]} style={fly}>
        <Path d="M 196 112 L 134 262 H 226 L 218 112 Z" fill={c.orb} opacity={c.night ? 0.1 : 0.5} />
        {/* tail */}
        <Path d="M 232 74 L 292 64 L 294 73 L 236 92 Z" fill={c.jacketDark} {...stroke} />
        <Path d="M 286 68 L 296 48 L 303 50 L 296 72 Z" fill={c.jacket} {...stroke} />
        {/* cabin */}
        <Path d="M 166 88 q 2 -27 36 -27 h 18 q 22 0 22 24 q 0 22 -24 22 h -34 q -18 0 -18 -19 z" fill={c.jacket} {...stroke} />
        <Path d="M 171 86 q 3 -18 25 -18 v 18 z" fill={c.paper} {...stroke} />
        <Rect x={204} y={70} width={17} height={16} rx={4} fill={c.paper} {...stroke} />
        <Path d="M 229 78 v 14 M 222 85 h 14" stroke={c.paper} strokeWidth={4} strokeLinecap="round" />
        {/* skids and mast */}
        <Path d="M 186 107 v 9 M 216 107 v 9 M 174 116 H 230" {...stroke} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M 206 61 v -9" {...stroke} strokeWidth={4} />
      </Part>
      <Part pivot={[206, 50]} style={blade}>
        <Path d="M 148 50 H 264" stroke={c.groundLine} strokeWidth={5} strokeLinecap="round" />
      </Part>
      <Trekker x={160} y={268} t={wave} blink={blink} pose="wave" />
    </>
  );
}
