import { HlmAccordion } from './lib/hlm-accordion.directive';
import { HlmAccordionContent } from './lib/hlm-accordion-content/hlm-accordion-content.component';
import { HlmAccordionContentLazy } from './lib/hlm-accordion-content-lazy.directive';
import { HlmAccordionItem } from './lib/hlm-accordion-item.directive';
import { HlmAccordionTrigger } from './lib/hlm-accordion-trigger/hlm-accordion-trigger.component';

export * from './lib/hlm-accordion.directive';
export * from './lib/hlm-accordion-content/hlm-accordion-content.component';
export * from './lib/hlm-accordion-content-lazy.directive';
export * from './lib/hlm-accordion-item.directive';
export * from './lib/hlm-accordion-trigger/hlm-accordion-trigger.component';

export const HlmAccordionImports = [
  HlmAccordion,
  HlmAccordionItem,
  HlmAccordionContent,
  HlmAccordionContentLazy,
  HlmAccordionTrigger,
] as const;
