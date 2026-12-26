import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrnAccordionContent } from '@spartan-ng/brain/accordion';
import { classes } from '@spartan-ng/helm/utils';

@Component({
  selector: 'hlm-accordion-content',
  exportAs: 'hlmAccordionContent',
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [{ directive: BrnAccordionContent, inputs: ['style'] }],
  host: {
    'data-slot': 'accordion-content',
  },
  templateUrl: './hlm-accordion-content.component.html',
  styleUrl: './hlm-accordion-content.component.scss',
})
export class HlmAccordionContent {
  constructor() {
    classes(
      () =>
        'text-sm transition-all data-[state=closed]:h-0 data-[state=open]:h-(--brn-accordion-content-height)',
    );
  }
}
