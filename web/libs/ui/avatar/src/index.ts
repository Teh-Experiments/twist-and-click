import { HlmAvatar } from './lib/hlm-avatar.directive';
import { HlmAvatarBadge } from './lib/hlm-avatar-badge.directive';
import { HlmAvatarFallback } from './lib/hlm-avatar-fallback.directive';
import { HlmAvatarGroup } from './lib/hlm-avatar-group.directive';
import { HlmAvatarGroupCount } from './lib/hlm-avatar-group-count.directive';
import { HlmAvatarImage } from './lib/hlm-avatar-image.directive';

export * from './lib/hlm-avatar.directive';
export * from './lib/hlm-avatar-badge.directive';
export * from './lib/hlm-avatar-fallback.directive';
export * from './lib/hlm-avatar-group.directive';
export * from './lib/hlm-avatar-group-count.directive';
export * from './lib/hlm-avatar-image.directive';

export const HlmAvatarImports = [
  HlmAvatar,
  HlmAvatarBadge,
  HlmAvatarFallback,
  HlmAvatarGroup,
  HlmAvatarGroupCount,
  HlmAvatarImage,
] as const;
