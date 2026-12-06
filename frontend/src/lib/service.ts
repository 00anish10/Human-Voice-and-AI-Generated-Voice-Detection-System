import type { AnalysisService, Settings } from '../types';
import { createLiveService } from './liveService';
import { createDemoService } from './mockService';

export function createService(settings: Settings): AnalysisService {
  return settings.mode === 'live'
    ? createLiveService(settings)
    : createDemoService(settings);
}
