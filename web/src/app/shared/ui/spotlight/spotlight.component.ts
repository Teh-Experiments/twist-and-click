import { Component, input } from '@angular/core';

/** The disc in the school's colour on the stage, holding a date or a count. */
@Component({
  selector: 'app-spotlight',
  host: {
    class:
      'bg-disc text-disc-foreground outline-glow/45 flex shrink-0 flex-col items-center justify-center rounded-full text-center outline-[1.5px] outline-offset-[9px] outline-solid',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  templateUrl: './spotlight.component.html',
  styleUrl: './spotlight.component.scss',
})
export class SpotlightComponent {
  readonly size = input(120);
}
