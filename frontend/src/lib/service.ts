import type { AnalysisService, Settings } from '../types';
import { createLiveService } from './liveService';

export function createService(settings: Settings): AnalysisService {
  return createLiveService(settings);
}
