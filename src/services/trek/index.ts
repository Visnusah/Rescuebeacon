import type { ITrekRepository } from '@/domain/repositories/trek.repository';
import { demoTrekService } from './demoTrek.service';

/**
 * Active trek repository binding.
 * Swap demoTrekService with an Express/MongoDB adapter later — stores & screens stay unchanged.
 */
export const trekRepository: ITrekRepository = demoTrekService;
