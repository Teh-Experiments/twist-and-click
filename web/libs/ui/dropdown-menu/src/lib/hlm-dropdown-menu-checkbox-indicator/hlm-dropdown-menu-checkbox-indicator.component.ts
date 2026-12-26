import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { iconoirCheck } from '@ng-icons/iconoir/regular';
import { classes } from '@spartan-ng/helm/utils';

@Component({
  selector: 'hlm-dropdown-menu-checkbox-indicator',
  exportAs: 'hlmDropdownMenuCheckboxIndicator',
  imports: [NgIcon],
  providers: [provideIcons({ iconoirCheck })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-slot': 'dropdown-menu-checkbox-item-indicator' },
  templateUrl: './hlm-dropdown-menu-checkbox-indicator.component.html',
  styleUrl: './hlm-dropdown-menu-checkbox-indicator.component.scss',
})
export class HlmDropdownMenuCheckboxIndicator {
  constructor() {
    classes(
      () =>
        'absolute end-2 flex items-center justify-center [&_ng-icon]:text-[length:--spacing(4)] pointer-events-none opacity-0 group-data-checked/dropdown-menu-checkbox:opacity-100',
    );
  }
}
