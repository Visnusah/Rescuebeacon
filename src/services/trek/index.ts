import { APP_CONFIG } from '@/core/config/env';
import { safeStorage } from '@/core/platform/storage';
import type { ITrekRepository } from '@/domain/repositories/trek.repository';
import { apiTrekSync, fetchTrekCatalog } from '@/services/api/trekSync';
import { DEMO_BASE_STATIONS, DEMO_ROUTES } from './demoTrek.seed';
import { DemoTrekService } from './demoTrek.service';
import { withTrekSync } from './syncedTrek.service';
import { createRemoteCatalog, createStaticCatalog } from './trekCatalog';

const CATALOG_KEY = 'rb.trek.catalog.v1';
const builtIn = { routes: DEMO_ROUTES, stations: DEMO_BASE_STATIONS };

/**
 * Active trek repository binding. Treks always run on the phone first (offline-first); with real
 * accounts, routes come from the RescueBeacon API and every change is mirrored back to it.
 */
export const trekRepository: ITrekRepository =
  APP_CONFIG.authMode === 'firebase'
    ? withTrekSync(
        new DemoTrekService(
          createRemoteCatalog({
            builtIn,
            fetchRemote: fetchTrekCatalog,
            readSaved: () => safeStorage.getJson<unknown>(CATALOG_KEY),
            save: (catalog) => safeStorage.setJson(CATALOG_KEY, catalog),
          })
        ),
        apiTrekSync
      )
    : new DemoTrekService(createStaticCatalog(builtIn));
