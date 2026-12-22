import { APP_CONFIG } from '@/core/config/env';
import type { ITrekRepository } from '@/domain/repositories/trek.repository';
import { apiTrekSync } from '@/services/api/trekSync';
import { demoTrekService } from './demoTrek.service';
import { withTrekSync } from './syncedTrek.service';

/**
 * Active trek repository binding. Treks always run on the phone first (offline-first); with real
 * accounts every change is also mirrored to the RescueBeacon API in the background.
 */
export const trekRepository: ITrekRepository =
  APP_CONFIG.authMode === 'firebase' ? withTrekSync(demoTrekService, apiTrekSync) : demoTrekService;
