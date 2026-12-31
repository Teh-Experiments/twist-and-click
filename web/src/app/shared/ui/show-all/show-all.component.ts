import { Component, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';

/**
 * Under a list that starts short: "Show all (12)" opens the rest and "Show
 * fewer" folds it again. The list decides how many it starts with, and draws
 * this only when there are more.
 */
@Component({
  selector: 'app-show-all',
  imports: [HlmButton, NgIcon, TranslatePipe],
  host: { class: 'block' },
  templateUrl: './show-all.component.html',
  styleUrl: './show-all.component.scss',
})
export class ShowAllComponent {
  /** How many there are in all. */
  readonly total = input.required<number>();
  readonly open = model(false);
}
