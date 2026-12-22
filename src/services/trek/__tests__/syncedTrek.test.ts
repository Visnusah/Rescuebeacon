/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { createAppError } from '@/core/errors/AppError';
import { err, ok } from '@/core/result/Result';
import type { ActiveTrek, PastTrekSummary } from '@/domain/entities';
import type { ITrekRepository } from '@/domain/repositories/trek.repository';
import { withTrekSync, type TrekSyncTarget } from '../syncedTrek.service';

const trek = { id: 'trk_1' } as ActiveTrek;
const summary = { id: 'trk_1', routeName: 'Langtang' } as PastTrekSummary;

/** Only the methods a test overrides do anything; the rest resolve ok(null). */
function fakeInner(overrides: Partial<ITrekRepository>): ITrekRepository {
  return new Proxy(overrides, {
    get: (target, key) =>
      (target as Record<string | symbol, unknown>)[key] ?? (() => Promise.resolve(ok(null))),
  }) as ITrekRepository;
}

function recordingSync() {
  const calls: string[] = [];
  const sync: TrekSyncTarget = {
    pushActive: async (t) => void calls.push(`active:${t.id}`),
    pushCompleted: async (s) => void calls.push(`completed:${s.id}`),
  };
  return { calls, sync };
}

test('successful changes push the new snapshot; reads push nothing', async () => {
  const { calls, sync } = recordingSync();
  const repo = withTrekSync(
    fakeInner({
      recordCheckIn: async () => ok(trek),
      getActiveTrek: async () => ok(trek),
    }),
    sync
  );
  await repo.getActiveTrek('u1');
  const res = await repo.recordCheckIn('u1', {
    checkpointId: 'c1',
    membersPresent: 3,
    online: true,
  });
  expect(res.ok).toBe(true);
  expect(calls).toEqual(['active:trk_1']);
});

test('failed changes push nothing', async () => {
  const { calls, sync } = recordingSync();
  const repo = withTrekSync(
    fakeInner({ raiseSos: async () => err(createAppError('TREK_NOT_ACTIVE', 'No trek')) }),
    sync
  );
  const res = await repo.raiseSos('u1', {
    fromCheckpointId: null,
    toCheckpointId: null,
    headcount: 2,
    online: false,
  });
  expect(res.ok).toBe(false);
  expect(calls).toEqual([]);
});

test('ending a trek pushes the completion summary', async () => {
  const { calls, sync } = recordingSync();
  const repo = withTrekSync(fakeInner({ endActiveTrek: async () => ok(summary) }), sync);
  await repo.endActiveTrek('u1');
  expect(calls).toEqual(['completed:trk_1']);
});

test('a rejecting sync target never breaks the local result', async () => {
  const sync: TrekSyncTarget = {
    pushActive: () => Promise.reject(new Error('offline')),
    pushCompleted: () => Promise.reject(new Error('offline')),
  };
  const repo = withTrekSync(fakeInner({ cancelSos: async () => ok(trek) }), sync);
  const res = await repo.cancelSos('u1');
  expect(res.ok && res.value.id).toBe('trk_1');
});
