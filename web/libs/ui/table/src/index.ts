import { HlmTableContainer } from './lib/hlm-table-container.directive';
import { HlmTable } from './lib/hlm-table.directive';
import { HlmTHead } from './lib/hlm-t-head.directive';
import { HlmTBody } from './lib/hlm-t-body.directive';
import { HlmTFoot } from './lib/hlm-t-foot.directive';
import { HlmTr } from './lib/hlm-tr.directive';
import { HlmTh } from './lib/hlm-th.directive';
import { HlmTd } from './lib/hlm-td.directive';
import { HlmCaption } from './lib/hlm-caption.directive';

export * from './lib/hlm-table-container.directive';
export * from './lib/hlm-table.directive';
export * from './lib/hlm-t-head.directive';
export * from './lib/hlm-t-body.directive';
export * from './lib/hlm-t-foot.directive';
export * from './lib/hlm-tr.directive';
export * from './lib/hlm-th.directive';
export * from './lib/hlm-td.directive';
export * from './lib/hlm-caption.directive';

export const HlmTableImports = [
  HlmCaption,
  HlmTableContainer,
  HlmTable,
  HlmTBody,
  HlmTd,
  HlmTFoot,
  HlmTh,
  HlmTHead,
  HlmTr,
] as const;
