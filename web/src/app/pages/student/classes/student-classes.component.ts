import { Component, computed, effect, inject, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LANGUAGES, LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { StudentApiService } from '../../../core/student-api.service';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { StudentSession } from '../../../core/school.model';
import { monthRange, namesMonths } from '../../../shared/dates.utils';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { SchoolContactComponent } from '../../../shared/school-contact/school-contact.component';
import { UI } from '../../../shared/ui.imports';
import { AwayService } from '../away/away.service';
import { PartnerAsksComponent } from '../partner-asks/partner-asks.component';
import { SessionActionsService } from '../session-actions/session-actions.service';
import { ClassCardComponent } from './class-card/class-card.component';
import { byTerm, pastByTerm } from './classes.utils';
import { DateStripComponent } from './date-strip/date-strip.component';
import { WaitingListsComponent } from './waiting-lists/waiting-lists.component';
import { loader } from '../../../shared/loader.utils';

const CODES = LANGUAGES.map((l) => l.code);

/**
 * "My classes": a card for each class the student is in, by term, where they
 * act on its next date and its partner and see how it is going; the full
 * classes they wait for; then what they took before, term by term. Each opens its own page, date by date.
 */
@Component({
  selector: 'app-student-classes-page',
  imports: [
    UI,
    RouterLink,
    PartnerAsksComponent,
    ClassCardComponent,
    DateStripComponent,
    WaitingListsComponent,
    SchoolContactComponent,
  ],
  templateUrl: './student-classes.component.html',
  styleUrl: './student-classes.component.scss',
})
export class StudentClassesComponent {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly partners = inject(StudentPartnersService);
  private readonly away = inject(AwayService);
  private readonly clock = inject(SchoolClockService);
  protected readonly actions = inject(SessionActionsService);

  protected readonly loaded = loader(
    () => true,
    () => this.api.myClasses(),
    { whenBack: true },
  );
  protected readonly data = computed(() => this.loaded.value() ?? null);

  protected readonly terms = computed(() => byTerm(this.data()?.current ?? []));
  /** The legend of the dates takes the colour of the first class. */
  protected readonly legendTint = computed(() =>
    disciplineTint(this.data()?.current[0]?.enrolment.class?.discipline),
  );
  /** What they took before, term by term. */
  protected readonly past = computed(() =>
    pastByTerm(this.data()?.past ?? []).map((g) => ({
      ...g,
      when: namesMonths(g.name, g.from, g.until, CODES)
        ? ''
        : monthRange(g.from, g.until, this.language.current()),
      items: g.items.map((c) => ({ ...c, tint: disciplineTint(c.class.discipline) })),
    })),
  );

  constructor() {
    // On opening the page, and again each time they come back to it.
    effect(() => {
      this.clock.visits();
      untracked(() => void this.partners.refreshQuietly());
    });
  }

  protected async report(s: StudentSession): Promise<void> {
    if (await this.actions.report(s, this.data()!.timezone)) await this.loaded.reload();
  }

  protected async withdraw(s: StudentSession): Promise<void> {
    if (await this.actions.withdraw(s)) await this.loaded.reload();
  }

  /** One notice for all their classes between two dates. */
  protected async goAway(): Promise<void> {
    if (await this.away.open()) await this.loaded.reload();
  }
}
