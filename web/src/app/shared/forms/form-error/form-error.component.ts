import { Component, input } from '@angular/core';

/** Why a form as a whole could not be sent, in red above its buttons; nothing while there is no text. */
@Component({
  selector: 'app-form-error',
  host: { class: 'block empty:hidden' },
  templateUrl: './form-error.component.html',
  styleUrl: './form-error.component.scss',
})
export class FormErrorComponent {
  readonly text = input.required<string>();
}
