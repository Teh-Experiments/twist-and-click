import { HlmSwitch } from './lib/hlm-switch/hlm-switch.component';
import { HlmSwitchThumb } from './lib/hlm-switch-thumb.directive';

export * from './lib/hlm-switch/hlm-switch.component';
export * from './lib/hlm-switch-thumb.directive';

export const HlmSwitchImports = [HlmSwitch, HlmSwitchThumb] as const;
