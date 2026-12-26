import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import { ThemeMode } from '../../core/models/theme.model';
import { THEME_MODES } from '../../core/theme-modes.config';

/** Light, dark or as the device, side by side with one pressed. */
@Component({
  selector: 'app-theme-modes',
  imports: [NgIcon, TranslatePipe, HlmToggleGroupImports],
  templateUrl: './theme-modes.component.html',
  styleUrl: './theme-modes.component.scss',
})
export class ThemeModesComponent {
  readonly mode = input.required<ThemeMode>();
  /** What the choice is for, already translated, for screen readers. */
  readonly label = input.required<string>();
  readonly picked = output<ThemeMode>();

  protected readonly modes = THEME_MODES;

  protected pick(value: unknown): void {
    this.picked.emit(value as ThemeMode);
  }
}
