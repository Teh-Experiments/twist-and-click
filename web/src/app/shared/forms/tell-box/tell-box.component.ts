import { Component, computed, inject, input, model } from '@angular/core';
import { FormCheckboxControl } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { SessionService } from '../../../core/session.service';

/**
 * "Tell them": whether the people a change touches hear of it. While the
 * school has no email account it says so before saving, not after: then it only
 * reaches the phones of those who turned notifications on.
 *
 *   <app-tell-box inputId="x" [formField]="form.notify" label="..." hint="..." />
 */
@Component({
  selector: 'app-tell-box',
  imports: [HlmCheckboxImports, TranslatePipe],
  templateUrl: './tell-box.component.html',
  styleUrl: './tell-box.component.scss',
})
export class TellBoxComponent implements FormCheckboxControl {
  private readonly session = inject(SessionService);

  readonly checked = model(false);
  readonly inputId = input.required<string>();
  /** What it does and, under it, what they are told. Translation keys or plain text. */
  readonly label = input.required<string>();
  readonly hint = input('');

  /** Only managers are told whether it is set up. */
  protected readonly mailOff = computed(() => this.session.school()?.mail_configured === false);
}
