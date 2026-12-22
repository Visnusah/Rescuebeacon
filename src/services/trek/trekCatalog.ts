import type { BaseStation, Route } from '../../domain/entities';

/** Routes and base stations hikers can choose. Admins edit them in the web console. */
export interface TrekCatalog {
  readonly routes: readonly Route[];
  readonly stations: readonly BaseStation[];
}

export interface TrekCatalogSource {
  /** What is known right now, without waiting. */
  current(): TrekCatalog;
  /** The newest catalog that can be had quickly: server, then saved copy, then built-in. */
  load(): Promise<TrekCatalog>;
}

export interface RemoteCatalogDeps {
  readonly builtIn: TrekCatalog;
  /** null when the server can't be reached. */
  readonly fetchRemote: () => Promise<unknown>;
  readonly readSaved: () => Promise<unknown>;
  readonly save: (catalog: TrekCatalog) => Promise<void>;
  readonly now?: () => number;
  /** A trailhead with weak signal must not hold up the scan. */
  readonly waitMs?: number;
}

const FRESH_MS = 60_000;

/** An empty catalog counts as unusable: nobody has set up routes in the console yet. */
function isUsable(value: unknown): value is TrekCatalog {
  if (!value || typeof value !== 'object') return false;
  const { routes, stations } = value as Partial<TrekCatalog>;
  return (
    Array.isArray(routes) &&
    routes.every((r) => typeof r?.id === 'string' && Array.isArray(r.checkpoints)) &&
    Array.isArray(stations) &&
    stations.length > 0 &&
    stations.every((s) => typeof s?.id === 'string' && Array.isArray(s.routeIds))
  );
}

export function createStaticCatalog(catalog: TrekCatalog): TrekCatalogSource {
  return { current: () => catalog, load: async () => catalog };
}

export function createRemoteCatalog(deps: RemoteCatalogDeps): TrekCatalogSource {
  const now = deps.now ?? Date.now;
  let catalog = deps.builtIn;
  let fetchedAt = -Infinity;
  let restored: Promise<void> | null = null;
  let fetching: Promise<void> | null = null;

  const restore = async () => {
    const saved = await deps.readSaved();
    if (fetchedAt === -Infinity && isUsable(saved)) catalog = saved;
  };
  const refresh = async () => {
    const remote = await deps.fetchRemote().catch(() => null);
    if (!isUsable(remote)) return;
    catalog = { routes: remote.routes, stations: remote.stations };
    fetchedAt = now();
    await deps.save(catalog);
  };

  return {
    current: () => catalog,
    async load() {
      await (restored ??= restore());
      if (now() - fetchedAt < FRESH_MS) return catalog;
      fetching ??= refresh().finally(() => {
        fetching = null;
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, deps.waitMs ?? 4_000);
      });
      // A slow answer still lands in `catalog` for next time.
      await Promise.race([fetching, timeout]);
      clearTimeout(timer);
      return catalog;
    },
  };
}
