import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { iconoirNavArrowRight } from '@ng-icons/iconoir/regular';
import { classes } from '@spartan-ng/helm/utils';

@Component({
  selector: 'hlm-dropdown-menu-item-sub-indicator',
  exportAs: 'hlmDropdownMenuItemSubIndicator',
  imports: [NgIcon],
  providers: [provideIcons({ iconoirNavArrowRight })],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hlm-dropdown-menu-item-sub-indicator.component.html',
  styleUrl: './hlm-dropdown-menu-item-sub-indicator.component.scss',
})
export class HlmDropdownMenuItemSubIndicator {
  constructor() {
    classes(() => 'ms-auto flex items-center justify-center');
  }
}
