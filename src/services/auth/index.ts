import { APP_CONFIG } from '@/core/config/env';
import type { IAuthRepository } from '@/domain/repositories/auth.repository';
import { demoAuthService } from './demoAuth.service';
import { firebaseAuthService } from './firebaseAuth.service';

/**
 * Active auth repository binding: Firebase Auth + RescueBeacon API when `.env.local` sets
 * EXPO_PUBLIC_AUTH_MODE=firebase (with the Firebase config); otherwise the offline demo.
 */
export const authRepository: IAuthRepository =
  APP_CONFIG.authMode === 'firebase' ? firebaseAuthService : demoAuthService;
