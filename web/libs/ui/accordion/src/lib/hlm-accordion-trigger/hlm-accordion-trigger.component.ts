import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { iconoirNavArrowDown } from '@ng-icons/iconoir/regular';
import { BrnAccordionImports } from '@spartan-ng/brain/accordion';
import { hlm } from '@spartan-ng/helm/utils';
import type { ClassValue } from 'cn';

@Component({
  selector: 'hlm-accordion-trigger',
  exportAs: 'hlmAccordionTrigger',
  imports: [BrnAccordionImports, NgIcon],
  providers: [provideIcons({ iconoirNavArrowDown })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hlm-accordion-trigger.component.html',
  styleUrl: './hlm-accordion-trigger.component.scss',
})
export class HlmAccordionTrigger {
  public readonly triggerClass = input<ClassValue>('');

  protected readonly _computedTriggerClass = computed(() =>
    hlm(
      'focus-visible:ring-ring focus-visible:border-ring focus-visible:after:border-ring **:data-[slot=accordion-trigger-icon]:text-muted-foreground! rounded-md py-4 text-start text-sm font-medium hover:underline focus-visible:ring-3 **:data-[slot=accordion-trigger-icon]:ms-auto **:data-[slot=accordion-trigger-icon]:text-[length:--spacing(4)] group/accordion-trigger relative flex flex-1 items-start justify-between border border-transparent transition-all outline-none aria-disabled:pointer-events-none aria-disabled:opacity-50',
      this.triggerClass(),
    ),
  );
}
