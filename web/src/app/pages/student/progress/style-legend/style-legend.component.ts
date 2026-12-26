import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LegendStyle } from '../progress.utils';

/**
 * Which colour is which dance style in the last weeks' calendar and bars:
 * a square of each colour with the style's name beside it.
 */
@Component({
  selector: 'app-style-legend',
  imports: [TranslatePipe],
  host: { class: 'block' },
  templateUrl: './style-legend.component.html',
  styleUrl: './style-legend.component.scss',
})
export class StyleLegendComponent {
  readonly styles = input.required<LegendStyle[]>();
}
