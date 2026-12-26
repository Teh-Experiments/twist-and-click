import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { HlmSwitch } from '@spartan-ng/helm/switch';
import { ThemeMode } from '../../../../../core/models/theme.model';
import { ThemeService } from '../../../../../core/theme.service';
import { ThemeModesComponent } from '../../../../../shared/theme-modes/theme-modes.component';
import { UI } from '../../../../../shared/ui.imports';

/**
 * Whether each person picks light or dark for themselves or, with the switch
 * off, the mode the school sets for everyone.
 */
@Component({
  selector: 'app-theme-lock',
  imports: [UI, HlmSwitch, ThemeModesComponent],
  templateUrl: './theme-lock.component.html',
  styleUrl: './theme-lock.component.scss',
})
export class ThemeLockComponent {
  private readonly theme = inject(ThemeService);
  private readonly injector = inject(Injector);
  private readonly modes = viewChild<ElementRef<HTMLElement>>('modes');

  /** The mode set for everyone, or null while each person picks theirs. */
  readonly lock = input.required<ThemeMode | null>();
  readonly picked = output<ThemeMode | null>();

  /** Switching the choice off starts from what is on screen, so nothing jumps. */
  protected setFree(free: boolean): void {
    this.picked.emit(free ? null : this.theme.dark() ? 'dark' : 'light');
    // The modes open where the bar with Save also comes up: move them clear of it.
    if (!free) {
      afterNextRender(() => this.modes()?.nativeElement.scrollIntoView({ block: 'nearest' }), {
        injector: this.injector,
      });
    }
  }
}
