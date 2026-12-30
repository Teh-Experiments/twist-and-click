import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { UI } from '../../../shared/ui.imports';
import { BadgesTabComponent } from './badges-tab/badges-tab.component';
import { ChallengesTabComponent } from './challenges-tab/challenges-tab.component';
import { DisciplinesTabComponent } from './disciplines-tab/disciplines-tab.component';
import { HolidaysTabComponent } from './holidays-tab/holidays-tab.component';
import { RoomsTabComponent } from './rooms-tab/rooms-tab.component';
import { TeachersTabComponent } from './teachers-tab/teachers-tab.component';
import { TermsTabComponent } from './terms-tab/terms-tab.component';

const TABS = [
  'disciplines',
  'rooms',
  'terms',
  'holidays',
  'teachers',
  'badges',
  'challenges',
] as const;
type SetupTab = (typeof TABS)[number];

/**
 * School setup, a tab for each thing, kept in ?tab=. Only the open tab is
 * drawn, so each loads its figures again when opened.
 */
@Component({
  selector: 'app-setup-page',
  imports: [
    HlmTabsImports,
    UI,
    DisciplinesTabComponent,
    RoomsTabComponent,
    TermsTabComponent,
    HolidaysTabComponent,
    TeachersTabComponent,
    BadgesTabComponent,
    ChallengesTabComponent,
  ],
  templateUrl: './setup.component.html',
  styleUrl: './setup.component.scss',
})
export class SetupComponent {
  private readonly router = inject(Router);

  /** From the ?tab= query parameter. */
  readonly tab = input<string>();
  protected readonly tabs = TABS;
  protected readonly current = computed<SetupTab>(() =>
    TABS.includes(this.tab() as SetupTab) ? (this.tab() as SetupTab) : 'disciplines',
  );

  protected select(tab: string): void {
    if (tab === this.current()) return;
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }
}
