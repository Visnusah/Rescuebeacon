import { useEffect, useMemo, useState } from 'react';
import { safeBattery } from '@/core/platform/battery';
import { safeNetwork } from '@/core/platform/network';
import type { ActiveTrek } from '@/domain/entities';
import { computeTrekStatus, type TrekStatusSnapshot } from '@/domain/status/trekStatus';
import { hasQueuedRecords, useTrekStore, type StatusActionContext } from '@/state/useTrekStore';

const TICK_MS = 15_000;

/** Wall clock that ticks every 15 s, shifted by the demo clock offset. */
export function useTrekClock(): number {
  const offsetMinutes = useTrekStore((s) => s.demo.clockOffsetMinutes);
  const [realNow, setRealNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setRealNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  // The demo offset applies at render time, so offset changes show instantly; the wall
  // clock itself only needs the 15 s tick.
  return realNow + offsetMinutes * 60_000;
}

export interface DeviceSignalsState {
  online: boolean;
  /** 0..100 or null (unknown — Simulator / web). */
  batteryPct: number | null;
  /** True when a demo toggle, not the device, produced the value. */
  offlineSimulated: boolean;
  batterySimulated: boolean;
}

/** Real connectivity + battery, with demo overrides layered on top. */
export function useDeviceSignals(): DeviceSignalsState {
  const forceOffline = useTrekStore((s) => s.demo.forceOffline);
  const batteryOverride = useTrekStore((s) => s.demo.batteryPctOverride);
  const [deviceOnline, setDeviceOnline] = useState(true);
  const [deviceBattery, setDeviceBattery] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    void safeNetwork.getIsOnline().then((v) => {
      if (alive) setDeviceOnline(v);
    });
    void safeBattery.getLevelPct().then((v) => {
      if (alive) setDeviceBattery(v);
    });
    const offNet = safeNetwork.subscribe(setDeviceOnline);
    const offBattery = safeBattery.subscribe(setDeviceBattery);
    return () => {
      alive = false;
      offNet();
      offBattery();
    };
  }, []);

  return {
    online: deviceOnline && !forceOffline,
    batteryPct: batteryOverride ?? deviceBattery,
    offlineSimulated: forceOffline,
    batterySimulated: batteryOverride !== null,
  };
}

export interface LiveTrekStatus {
  trek: ActiveTrek;
  status: TrekStatusSnapshot;
  signals: DeviceSignalsState;
  nowMs: number;
  /** Pass to store actions so records use the demo clock and the real/simulated signal. */
  actionContext: StatusActionContext;
}

/** Live escalation status for the active trek; null when there is no trek. */
export function useTrekStatus(): LiveTrekStatus | null {
  const trek = useTrekStore((s) => s.activeTrek);
  const flushOutbox = useTrekStore((s) => s.flushOutbox);
  const nowMs = useTrekClock();
  const signals = useDeviceSignals();

  // Deliver anything queued as soon as there is signal again.
  const online = signals.online;
  const queued = trek ? hasQueuedRecords(trek) : false;
  useEffect(() => {
    if (online && queued) void flushOutbox();
  }, [online, queued, flushOutbox]);

  const batteryPct = signals.batteryPct;
  const status = useMemo(
    () => (trek ? computeTrekStatus(trek, nowMs, { batteryPct }) : null),
    [trek, nowMs, batteryPct]
  );

  if (!trek || !status) return null;
  return { trek, status, signals, nowMs, actionContext: { nowMs, online } };
}
