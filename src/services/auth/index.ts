import type { IAuthRepository } from '@/domain/repositories/auth.repository';
import { demoAuthService } from './demoAuth.service';

/**
 * Active auth repository binding.
 * Swap demoAuthService with firebaseAuthService when connecting Firebase + Express API.
 */
export const authRepository: IAuthRepository = demoAuthService;
