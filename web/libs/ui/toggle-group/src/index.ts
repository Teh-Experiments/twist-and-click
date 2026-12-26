import { HlmToggleGroup } from './lib/hlm-toggle-group.directive';
import { HlmToggleGroupItem } from './lib/hlm-toggle-group-item.directive';

export * from './lib/hlm-toggle-group.directive';
export * from './lib/hlm-toggle-group-item.directive';
export * from './lib/hlm-toggle-group.token';

export const HlmToggleGroupImports = [HlmToggleGroup, HlmToggleGroupItem] as const;
