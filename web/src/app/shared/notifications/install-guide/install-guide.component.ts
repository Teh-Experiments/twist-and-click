import { Component } from '@angular/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { injectDialogRef } from '../../dialog.service';
import { UI } from '../../ui.imports';

/**
 * How to put the app on the home screen of an iPhone or iPad, the only place
 * where Apple lets a web app send notifications. No browser there can do it
 * for them, so it is a list of steps.
 */
@Component({
  selector: 'app-install-guide',
  host: { class: 'flex flex-col gap-6' },
  imports: [UI, HlmDialogImports],
  templateUrl: './install-guide.component.html',
  styleUrl: './install-guide.component.scss',
})
export class InstallGuideComponent {
  protected readonly ref = injectDialogRef();
  protected readonly steps = [
    { icon: 'iconoirShareIos', key: 'push.guide.share' },
    { icon: 'iconoirPlusSquare', key: 'push.guide.add' },
    { icon: 'iconoirSmartphoneDevice', key: 'push.guide.open' },
    { icon: 'iconoirBellNotification', key: 'push.guide.turnOn' },
  ];
}
