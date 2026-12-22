import { useRouter } from 'expo-router';
import { Check, MailWarning, RefreshCw } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DemoNoticeBanner } from '@/components/feedback/DemoNoticeBanner';
import { EmptyStateCard, SyncStatusCard } from '@/components/feedback/SystemStateCards';
import { GlassCard } from '@/components/layout/GlassCard';
import { TabScreenScaffold } from '@/components/layout/TabScreenScaffold';
import { SafeWidget } from '@/core/errors/SafeWidget';
import { safeHaptics } from '@/core/platform/haptics';
import { useAppTheme } from '@/core/theme/ThemeContext';
import { Radii, TouchTargets } from '@/core/theme/tokens';
import {
  ACTIVITY_FILTERS,
  buildActivityLog,
  countPendingDelivery,
  filterActivity,
  isPendingDelivery,
  type ActivityEntry,
  type ActivityFilter,
} from '@/domain/status/trekActivity';
import { describeSyncState, summarizeOutbox } from '@/domain/status/systemStates';
import { useTrekStore } from '@/state/useTrekStore';
import { useTrekStatus } from '../hooks/useTrekStatus';

type RetryNotice = 'offline' | 'sent' | null;

/** Phase 5 — Activity Log & Outbox. */
export function ActivityScreen() {
  const router = useRouter();
  const { palette } = useAppTheme();
  const live = useTrekStatus();
  const isBusy = useTrekStore((s) => s.isBusy);
  const retryOutbox = useTrekStore((s) => s.retryOutbox);
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [notice, setNotice] = useState<RetryNotice>(null);

  if (!live) {
    return (
      <TabScreenScaffold eyebrow="Log & outbox" title="Activity">
        <EmptyStateCard
          title="No activity yet"
          body="Check-ins, plan changes and alerts are logged here, even offline."
          actionLabel="Start a trek"
          onAction={() => router.push('/start-trek')}
        />
      </TabScreenScaffold>
    );
  }

  const log = buildActivityLog(live.trek);
  const entries = filterActivity(log, filter);
  const pending = countPendingDelivery(log);
  const sync = describeSyncState({
    online: live.signals.online,
    outbox: summarizeOutbox(live.trek),
    batteryPct: live.signals.batteryPct,
  });

  const retry = async () => {
    const outcome = await retryOutbox(live.actionContext);
    if (outcome === 'sent') {
      void safeHaptics.success();
      setNotice('sent');
    } else if (outcome === 'offline') {
      void safeHaptics.warning();
      setNotice('offline');
    } else {
      setNotice(null);
    }
  };

  return (
    <TabScreenScaffold eyebrow="Log & outbox" title="Activity">
      <SafeWidget name="OutboxNotice">
        {sync ? (
          <SyncStatusCard
            title={sync.title}
            body={sync.body}
            offline={sync.offline}
            batteryBadge={sync.batteryBadge}
            onRetry={sync.showRetry ? () => void retry() : undefined}
            retrying={isBusy}
          />
        ) : (
          <GlassCard padding={18}>
            <View style={styles.noticeRow}>
              <MailWarning size={24} color={palette.accent} />
              <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
                {pending > 0
                  ? `${pending} waiting to send. Messages wait here until a connection is available.`
                  : 'Messages wait here until a connection is available.'}
              </Text>
            </View>
          </GlassCard>
        )}
      </SafeWidget>

      {notice === 'offline' ? (
        <DemoNoticeBanner
          tone="error"
          title="Still no signal"
          subtitle="Everything stays queued on this phone and sends automatically when you’re back online."
          actionLabel="OK"
          onAction={() => setNotice(null)}
        />
      ) : notice === 'sent' ? (
        <DemoNoticeBanner
          title="Sent"
          subtitle="Queued records were delivered."
          actionLabel="OK"
          onAction={() => setNotice(null)}
        />
      ) : null}

      <SafeWidget name="ActivityFilters">
        <FilterSegment value={filter} onChange={setFilter} />
      </SafeWidget>

      <SafeWidget name="ActivityTimeline">
        <View style={styles.timeline}>
          <View style={[styles.rail, { backgroundColor: palette.accentBorder }]} />
          {entries.length === 0 ? (
            <EmptyStateCard
              title="Nothing here yet"
              body={
                filter === 'alerts'
                  ? 'No alerts: OK pings, splits and SOS show up here.'
                  : filter === 'plans'
                    ? 'Plan changes made at checkpoints show up here.'
                    : 'Check-ins appear after each checkpoint scan.'
              }
            />
          ) : (
            entries.map((e) => (
              <ActivityRow key={e.id} entry={e} busy={isBusy} onRetry={() => void retry()} />
            ))
          )}
        </View>
      </SafeWidget>
    </TabScreenScaffold>
  );
}

function FilterSegment({
  value,
  onChange,
}: {
  value: ActivityFilter;
  onChange: (f: ActivityFilter) => void;
}) {
  const { palette, highContrast } = useAppTheme();
  return (
    <View
      style={[
        styles.segment,
        {
          borderColor: palette.borderSubtle,
          backgroundColor: palette.surface,
        },
      ]}
      accessibilityRole="tablist"
    >
      {ACTIVITY_FILTERS.map((f) => {
        const active = f.id === value;
        return (
          <Pressable
            key={f.id}
            onPress={() => onChange(f.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={[
              styles.segmentItem,
              {
                minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight - 4,
                backgroundColor: active ? palette.accent : 'transparent',
              },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? palette.accentText : palette.textSecondary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {f.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ActivityRow({
  entry,
  busy,
  onRetry,
}: {
  entry: ActivityEntry;
  busy: boolean;
  onRetry: () => void;
}) {
  const { palette, highContrast } = useAppTheme();
  const pending = isPendingDelivery(entry.deliveryState);
  const stateLabel = entry.deliveryState === 'failed' ? 'Failed' : pending ? 'Queued' : 'Delivered';

  return (
    <View style={styles.rowWrap}>
      <View
        style={[
          styles.dot,
          pending
            ? {
                backgroundColor: palette.accent,
                borderColor: palette.accentBorder,
              }
            : {
                backgroundColor: palette.canvas,
                borderColor: palette.textSecondary,
              },
        ]}
      />
      <GlassCard padding={18} style={styles.flex}>
        <View accessible accessibilityLabel={`${entry.title}. ${entry.detail}. ${stateLabel}.`}>
          <View style={styles.rowHeader}>
            <Text style={[styles.rowTitle, { color: palette.textPrimary }]}>{entry.title}</Text>
            <View
              style={[
                styles.state,
                {
                  backgroundColor: pending ? palette.surfaceElevated : palette.accentSoft,
                },
              ]}
            >
              {pending ? null : <Check size={14} color={palette.accent} />}
              <Text
                style={[
                  styles.stateText,
                  { color: pending ? palette.textSecondary : palette.accent },
                ]}
              >
                {stateLabel}
              </Text>
            </View>
          </View>
          <Text style={[styles.rowDetail, { color: palette.textSecondary }]}>{entry.detail}</Text>
        </View>
        {pending ? (
          <Pressable
            onPress={onRetry}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Retry sending ${entry.title}`}
            style={({ pressed }) => [
              styles.retry,
              {
                minHeight: highContrast ? TouchTargets.gloveMinHeight : TouchTargets.minHeight - 2,
                backgroundColor: pressed ? palette.accentPressed : palette.accent,
                opacity: busy ? 0.6 : 1,
              },
            ]}
          >
            <RefreshCw size={16} color={palette.accentText} />
            <Text style={[styles.retryText, { color: palette.accentText }]}>Retry now</Text>
          </Pressable>
        ) : null}
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  noticeText: { flex: 1, fontSize: 15, lineHeight: 21 },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radii.pill,
    padding: 5,
    gap: 4,
  },
  segmentItem: {
    // Sized by its label, so "Check-ins" gets more room than "All".
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    paddingHorizontal: 8,
  },
  segmentText: { fontSize: 16, fontWeight: '600' },
  timeline: { gap: 14, paddingLeft: 28 },
  rail: {
    position: 'absolute',
    left: 7,
    top: 8,
    bottom: 8,
    width: 2,
    borderRadius: 1,
  },
  rowWrap: { flexDirection: 'row', alignItems: 'center' },
  dot: {
    position: 'absolute',
    left: -28,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  rowTitle: { flex: 1, fontSize: 19, fontWeight: '700', lineHeight: 25 },
  rowDetail: { fontSize: 15, marginTop: 6, lineHeight: 21 },
  state: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  stateText: { fontSize: 13.5, fontWeight: '600' },
  retry: {
    marginTop: 14,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radii.pill,
    paddingHorizontal: 20,
  },
  retryText: { fontSize: 16, fontWeight: '600' },
});
