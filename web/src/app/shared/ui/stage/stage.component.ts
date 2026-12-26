import { Component } from '@angular/core';

/**
 * The dark top of a main screen. On phones it runs from edge to edge under
 * the top bar, which has the same colour; from tablets up it is a rounded card.
 * A thin ring in the school's colour sits behind the content.
 */
@Component({
  selector: 'app-stage',
  host: {
    class:
      'bg-stage text-stage-foreground relative isolate -mx-4 -mt-6 block overflow-hidden rounded-b-stage px-5 pt-3 pb-6 sm:mx-0 sm:mt-0 sm:rounded-stage sm:p-7',
  },
  templateUrl: './stage.component.html',
  styleUrl: './stage.component.scss',
})
export class StageComponent {}
