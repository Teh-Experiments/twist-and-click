import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { AddressService } from '../../../core/address.service';
import { SettingsApiService } from '../../../core/settings-api.service';
import { SystemApiService } from '../../../core/system-api.service';
import { UI } from '../../../shared/ui.imports';
import { AppearanceTabComponent } from './appearance-tab/appearance-tab.component';
import { EmailTabComponent } from './email-tab/email-tab.component';
import { ManagersTabComponent } from './managers-tab/managers-tab.component';
import { RecapsTabComponent } from './recaps-tab/recaps-tab.component';
import { RulesTabComponent } from './rules-tab/rules-tab.component';
import { SystemTabComponent } from './system-tab/system-tab.component';
import { loader } from '../../../shared/loader.utils';

const SECTIONS = ['rules', 'recaps', 'appearance', 'email', 'managers', 'system'] as const;
type Section = (typeof SECTIONS)[number];

/**
 * School settings in six sections, kept in ?section=: school rules,
 * recap videos, appearance (skin, logo, colours, light or dark), the email account, the managers,
 * and the system. Each section is its own component; this page loads the
 * settings and system information they share.
 */
@Component({
  selector: 'app-settings-page',
  imports: [
    UI,
    HlmTabsImports,
    RulesTabComponent,
    RecapsTabComponent,
    AppearanceTabComponent,
    EmailTabComponent,
    ManagersTabComponent,
    SystemTabComponent,
  ],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  private readonly settingsApi = inject(SettingsApiService);
  private readonly systemApi = inject(SystemApiService);
  private readonly address = inject(AddressService);

  /** From the ?section= query parameter. */
  readonly section = input<string>();
  protected readonly sections = SECTIONS;
  protected readonly current = computed<Section>(() =>
    SECTIONS.includes(this.section() as Section) ? (this.section() as Section) : 'rules',
  );

  /** System has been looked at: it asks for a lot, so it isn't drawn before. */
  protected readonly systemOpened = linkedSignal<Section, boolean>({
    source: this.current,
    computation: (section, before) => before?.value || section === 'system',
  });

  protected readonly settings = loader(() => this.settingsApi.get());
  protected readonly system = loader(() => this.systemApi.system());

  protected select(section: string): void {
    if (section === this.current()) return;
    // The emails' filter belongs to the section they leave.
    this.address.write({ section, outbox: null });
  }
}
