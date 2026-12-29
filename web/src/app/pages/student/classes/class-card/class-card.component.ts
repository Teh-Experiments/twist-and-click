import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { MyClass } from '../../../../core/models/student-classes.model';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { formatDate, fromIsoDate } from '../../../../shared/dates.utils';
import { disciplineTint } from '../../../../shared/discipline-colour.utils';
import { changeTexts, countKey } from '../../../../shared/labels.utils';
import { PartnerLineComponent } from '../../../../shared/partners/partner-line/partner-line.component';
import { RoleChipComponent } from '../../../../shared/role-chip/role-chip.component';
import { UI } from '../../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../../shared/usual-times/usual-times.component';
import { SessionActionsComponent } from '../../session-actions/session-actions.component';
import { ClassPartnerComponent } from '../class-partner/class-partner.component';
import { classLine } from '../classes.utils';
import { DateStripComponent } from '../date-strip/date-strip.component';

/**
 * One of the student's classes: when and where, the next date with "I can't
 * come", their partner or the button to ask for one, and how the term is
 * going, date by date. Its name and last line open the class's own page.
 */
@Component({
  selector: 'app-class-card',
  imports: [
    UI,
    RouterLink,
    PartnerLineComponent,
    SessionActionsComponent,
    ClassPartnerComponent,
    DateStripComponent,
    RoleChipComponent,
    UsualTimesComponent,
  ],
  host: { class: 'block' },
  templateUrl: './class-card.component.html',
  styleUrl: './class-card.component.scss',
})
export class ClassCardComponent {
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;

  readonly item = input.required<MyClass>();
  readonly busy = input(false);
  readonly absenceMax = input<number | null>(null);
  readonly report = output<void>();
  readonly withdraw = output<void>();

  protected readonly class = computed(() => this.item().enrolment.class!);
  protected readonly tint = computed(() => disciplineTint(this.class().discipline));
  protected readonly line = computed(() => classLine(this.class(), this.language.current()));
  protected readonly change = computed(() =>
    changeTexts(this.item().change, this.language.current()),
  );
  /** The dates left are only counted once the term is under way. */
  protected readonly started = computed(
    () => (this.item().enrolment.term?.starts_on ?? '') <= this.today(),
  );
  /** Dates have gone by, whether or not they count for the student: a pause leaves them out. */
  protected readonly begun = computed(() =>
    this.item().dates.some((d) => d.date < this.today() && d.state !== 'cancelled'),
  );
  protected readonly leftKey = computed(() => countKey('myClasses.left', this.item().stats.left));

  /** The next date: its circle and the day in words. */
  protected readonly next = computed(() => {
    const session = this.item().next;
    if (!session) return null;
    const lang = this.language.current();
    return {
      session,
      weekday: formatDate(session.date, lang, { weekday: 'short' }).replace('.', ''),
      day: String(fromIsoDate(session.date).getDate()),
      label: formatDate(session.date, lang, { weekday: 'long', day: 'numeric', month: 'long' }),
    };
  });
}
