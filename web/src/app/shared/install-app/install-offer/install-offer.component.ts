import { Component, inject } from '@angular/core';
import { actionRunner } from '../../action-runner.utils';
import { UI } from '../../ui.imports';
import { InstallAppService } from '../install-app.service';

/** Suggests installing the app, on Home. Whoever shows it asks InstallAppService whether to. */
@Component({
  selector: 'app-install-offer',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './install-offer.component.html',
  styleUrl: './install-offer.component.scss',
})
export class InstallOfferComponent {
  protected readonly app = inject(InstallAppService);
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  protected async install(): Promise<void> {
    await this.action.run(() => this.app.install());
  }
}
