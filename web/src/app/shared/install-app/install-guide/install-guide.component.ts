import { Component } from '@angular/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HomeScreenWay } from '../../../core/models/home-screen.model';
import { injectDialogData, injectDialogRef } from '../../dialog.service';
import { UI } from '../../ui.imports';

export interface InstallGuideData {
  /** Of which browser: the iPhone's and iPad's, or the menu of an Android one. */
  steps: Exclude<HomeScreenWay, 'ask'>;
  /** They came for the notifications, which an iPhone only allows from there. */
  push?: boolean;
}

const STEPS = {
  apple: [
    { icon: 'iconoirShareIos', key: 'push.guide.share' },
    { icon: 'iconoirPlusSquare', key: 'push.guide.add' },
    { icon: 'iconoirSmartphoneDevice', key: 'push.guide.open' },
  ],
  menu: [
    { icon: 'iconoirMoreVert', key: 'installApp.menu' },
    { icon: 'iconoirPlusSquare', key: 'installApp.add' },
    { icon: 'iconoirSmartphoneDevice', key: 'installApp.open' },
  ],
};
const TURN_ON = { icon: 'iconoirBellNotification', key: 'push.guide.turnOn' };

/** How to put the app on the home screen, step by step, where the browser can't do it for them. */
@Component({
  selector: 'app-install-guide',
  host: { class: 'flex flex-col gap-6' },
  imports: [UI, HlmDialogImports],
  templateUrl: './install-guide.component.html',
  styleUrl: './install-guide.component.scss',
})
export class InstallGuideComponent {
  protected readonly ref = injectDialogRef();
  private readonly data = injectDialogData<InstallGuideData>();
  /** Apple's and Android's own names for the home screen differ in some languages. */
  protected readonly title = this.data.steps === 'menu' ? 'installApp.title' : 'push.guide.title';
  protected readonly why = this.data.push ? 'push.guide.why' : 'installApp.why';
  protected readonly steps = [...STEPS[this.data.steps], ...(this.data.push ? [TURN_ON] : [])];
}
