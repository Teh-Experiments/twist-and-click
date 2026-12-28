import { Component, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { FORM } from '../../../../../shared/form.imports';

/** A rule of the school that is on or off: its switch, its name and what it does. */
@Component({
  selector: 'app-rule-switch',
  imports: [FORM, TranslatePipe],
  templateUrl: './rule-switch.component.html',
  styleUrl: './rule-switch.component.scss',
})
export class RuleSwitchComponent {
  readonly inputId = input.required<string>();
  /** The key of its name; what it does is the same key with "Hint" after it. */
  readonly text = input.required<string>();
  readonly field = input.required<FieldTree<boolean>>();
}
