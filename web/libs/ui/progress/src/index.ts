import { HlmProgress } from './lib/hlm-progress.directive';
import { HlmProgressIndicator } from './lib/hlm-progress-indicator.directive';

export * from './lib/hlm-progress.directive';
export * from './lib/hlm-progress-indicator.directive';

export const HlmProgressImports = [HlmProgress, HlmProgressIndicator] as const;
