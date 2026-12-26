import { HlmTabs } from './lib/hlm-tabs.directive';
import { HlmTabsContent } from './lib/hlm-tabs-content.directive';
import { HlmTabsContentLazy } from './lib/hlm-tabs-content-lazy.directive';
import { HlmTabsList } from './lib/hlm-tabs-list.directive';
import { HlmTabsPaginatedList } from './lib/hlm-tabs-paginated-list/hlm-tabs-paginated-list.component';
import { HlmTabsTrigger } from './lib/hlm-tabs-trigger.directive';

export * from './lib/hlm-tabs.directive';
export * from './lib/hlm-tabs-content.directive';
export * from './lib/hlm-tabs-content-lazy.directive';
export * from './lib/hlm-tabs-list.directive';
export * from './lib/hlm-tabs-paginated-list/hlm-tabs-paginated-list.component';
export * from './lib/hlm-tabs-trigger.directive';

export const HlmTabsImports = [
  HlmTabs,
  HlmTabsList,
  HlmTabsTrigger,
  HlmTabsContent,
  HlmTabsContentLazy,
  HlmTabsPaginatedList,
] as const;
