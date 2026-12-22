/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import type { BaseStation, Route } from '../../../domain/entities';
import { createRemoteCatalog, type TrekCatalog } from '../trekCatalog';

const catalog = (id: string): TrekCatalog => ({
  routes: [{ id: `rt_${id}`, checkpoints: [] } as unknown as Route],
  stations: [{ id: `stn_${id}`, routeIds: [`rt_${id}`] } as unknown as BaseStation],
});
const idOf = (c: TrekCatalog) => c.stations[0]?.id;

function setup(remote: () => Promise<unknown>, saved: unknown = null) {
  const state = { saved, calls: 0, now: 0 };
  const source = createRemoteCatalog({
    builtIn: catalog('builtin'),
    fetchRemote: () => {
      state.calls += 1;
      return remote();
    },
    readSaved: async () => state.saved,
    save: async (c) => {
      state.saved = c;
    },
    now: () => state.now,
    waitMs: 10,
  });
  return { source, state };
}

describe('trek catalog', () => {
  test('uses the server and saves a copy', async () => {
    const { source, state } = setup(async () => catalog('server'));
    expect(idOf(await source.load())).toBe('stn_server');
    expect(idOf(source.current())).toBe('stn_server');
    expect(idOf(state.saved as TrekCatalog)).toBe('stn_server');
  });

  test('offline: the saved copy, or the built-in routes on a new phone', async () => {
    expect(idOf(await setup(async () => null, catalog('saved')).source.load())).toBe('stn_saved');
    const rejected = setup(() => Promise.reject(new Error('offline')));
    expect(idOf(await rejected.source.load())).toBe('stn_builtin');
  });

  test('an empty or malformed server catalog never replaces a usable one', async () => {
    for (const bad of [{ routes: [], stations: [] }, { routes: 'x' }, { routes: [{}], stations: [{}] }]) {
      expect(idOf(await setup(async () => bad).source.load())).toBe('stn_builtin');
    }
  });

  test('a slow server does not hold up the scan, and its answer is used next time', async () => {
    let answer: (value: unknown) => void = () => {};
    const { source } = setup(() => new Promise((resolve) => (answer = resolve)), catalog('saved'));
    expect(idOf(await source.load())).toBe('stn_saved');
    answer(catalog('server'));
    expect(idOf(await source.load())).toBe('stn_server');
  });

  test('asks the server at most once a minute', async () => {
    const { source, state } = setup(async () => catalog('server'));
    await source.load();
    await source.load();
    expect(state.calls).toBe(1);
    state.now = 61_000;
    await source.load();
    expect(state.calls).toBe(2);
  });
});
