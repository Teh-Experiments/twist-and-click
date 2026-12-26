import {
  Component,
  Injector,
  afterNextRender,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { HlmSwitch, HlmSwitchImports } from '@spartan-ng/helm/switch';
import { NotifyService } from '../../../core/notify.service';
import { keepFocus } from '../../keep-focus.utils';

/**
 * A switch that is saved as soon as it is flipped, outside a form. When it
 * could not be saved it says why and goes back, so it always shows what the
 * school really has.
 */
@Component({
  selector: 'app-saved-switch',
  imports: [HlmSwitchImports],
  host: { class: 'inline-flex shrink-0' },
  templateUrl: './saved-switch.component.html',
  styleUrl: './saved-switch.component.scss',
})
export class SavedSwitchComponent {
  private readonly notify = inject(NotifyService);
  private readonly injector = inject(Injector);

  /** As it is saved. */
  readonly checked = input.required<boolean>();
  /** Saves it; fails when it could not be saved. */
  readonly save = input.required<(on: boolean) => Promise<unknown>>();
  readonly disabled = input(false);
  /** For the label's `for`. */
  readonly inputId = input<string | null>(null);

  protected readonly saving = signal(false);
  private readonly control = viewChild.required(HlmSwitch);

  protected async flip(on: boolean): Promise<void> {
    this.saving.set(true);
    // The switch only goes back once it has been drawn the other way.
    const drawn = new Promise<void>((done) =>
      afterNextRender(() => done(), { injector: this.injector }),
    );
    try {
      await keepFocus(() => this.save()(on));
    } catch (err) {
      await drawn;
      this.control().checked.set(this.checked());
      this.notify.error(err);
    } finally {
      this.saving.set(false);
    }
  }
}
