import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CouplesApiService } from '../../../../core/couples-api.service';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ClassWithCounts, Term, TermChange, TermDates } from '../../../../core/school.model';
import { TermChangeApiService } from '../../../../core/term-change-api.service';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { countKey } from '../../../../shared/labels.utils';
import { RenewalRemindersService } from '../../../../shared/renewal-reminders.service';
import { UI } from '../../../../shared/ui.imports';
import { formatSpan } from '../../setup/setup-records.utils';
import { TERM_FIELDS } from '../../setup/term-form.config';
import { openTermPrices } from '../../setup/term-prices/term-prices.component';
import { EnrolmentsService } from '../enrolments.service';
import { showSkipped } from '../skipped-dialog/skipped-dialog.component';
import { AnswerListComponent, Mark } from './answer-list/answer-list.component';
import { ChangeStepComponent } from './change-step/change-step.component';
import { ClassChecksComponent } from './class-checks/class-checks.component';
import {
  addedLater,
  answerGroups,
  classChecks,
  overfull,
  termAfter,
  toEnrol,
} from './term-change.utils';
import { loader } from '../../../../shared/loader.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';

interface Loaded {
  change: TermChange;
  /** The new term's classes with who is in them now. */
  classes: ClassWithCounts[];
  /** Partner requests of the new term waiting for the school. */
  requests: number;
}

/**
 * The guide from the term that ends to the next one, in four steps: the new
 * term, who goes on (as the managers mark it), enrolling them all at once,
 * and the classes worth a look. A step that is done folds, and nothing is
 * locked: any step can be opened again.
 */
@Component({
  selector: 'app-term-change-page',
  imports: [UI, RouterLink, ChangeStepComponent, AnswerListComponent, ClassChecksComponent],
  templateUrl: './term-change.component.html',
  styleUrl: './term-change.component.scss',
})
export class TermChangeComponent {
  private readonly api = inject(TermChangeApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly enrolmentsApi = inject(EnrolmentsApiService);
  private readonly couples = inject(CouplesApiService);
  private readonly reminders = inject(RenewalRemindersService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  private readonly enrolments = inject(EnrolmentsService);

  protected readonly loaded = loader(
    () => true,
    () => this.load(),
  );
  protected readonly change = computed(() => this.loaded.value()?.change ?? null);
  private readonly classes = computed(() => this.loaded.value()?.classes ?? []);
  protected readonly requests = computed(() => this.loaded.value()?.requests ?? 0);
  private readonly action = actionRunner(() => this.loaded.reload());
  protected readonly busy = this.action.busy;
  protected readonly countKey = countKey;

  private readonly students = computed(() => this.change()?.students ?? []);
  private readonly answers = computed(() => {
    const [unanswered, stays, leaves] = answerGroups(this.students()).map((g) => g.students);
    return { unanswered, stays, leaves };
  });
  protected readonly unanswered = computed(() => this.answers().unanswered.length);
  protected readonly stays = computed(() => this.answers().stays.length);
  protected readonly leaves = computed(() => this.answers().leaves.length);

  protected readonly waiting = computed(() => toEnrol(this.students()));
  protected readonly enrolled = computed(() => this.students().filter((s) => s.enrolled).length);
  protected readonly tooMany = computed(() => overfull(this.waiting(), this.classes()));
  protected readonly checks = computed(() =>
    classChecks(this.classes(), (c) => this.enrolments.gap(c)),
  );

  /** Classes joined after being enrolled in the new term, missing there. */
  protected readonly later = computed(() => addedLater(this.students()));

  /** Which steps are done. */
  protected readonly done = computed(() => {
    const term = !!this.change()?.next;
    const who = !this.unanswered();
    const enrol = term && !this.waiting().length && this.enrolled() > 0;
    const check = !this.checks().length && !this.requests() && !this.later().length;
    return { term, who, enrol, check: enrol && check };
  });

  protected readonly ended = computed(
    () => (this.change()?.term?.ends_on ?? '') < this.clock.today(),
  );

  protected date(iso: string): string {
    return formatDate(iso, this.language.current(), { day: 'numeric', month: 'long' });
  }

  protected span(t: TermDates): string {
    return formatSpan(t, this.language.current());
  }

  protected async createTerm(term: TermDates): Promise<void> {
    const created = await openForm(this.dialogs, {
      title: 'setup.term.add',
      fields: TERM_FIELDS,
      value: termAfter(term),
      save: (v: Partial<Term>) => this.setupApi.createTerm(v),
    });
    if (created) await this.loaded.reload();
  }

  protected async prices(term: TermDates): Promise<void> {
    try {
      await openTermPrices(this.dialogs, this.setupApi, term);
    } catch (err) {
      this.notify.error(err);
    }
  }

  /** Shown at once; put back if it could not be saved. */
  protected async mark({ student, goingOn }: Mark): Promise<void> {
    this.setMark(student.id, goingOn);
    try {
      await this.api.mark(this.change()!.term!.id, student.id, goingOn);
    } catch (err) {
      this.setMark(student.id, student.going_on);
      this.notify.error(err);
    }
  }

  protected async remind(next: TermDates): Promise<void> {
    const ids = this.answers().unanswered.map((s) => s.id);
    if (await this.reminders.send(next, ids)) await this.loaded.reload();
  }

  protected async enrol(term: TermDates): Promise<void> {
    await this.action.run(async () => {
      const { students, skipped } = await this.api.enrol(term.id);
      if (students || !skipped.length)
        this.notify.success(countKey('termChange.enrol.enrolled', students), { n: students });
      await showSkipped(this.dialogs, skipped);
    });
  }

  private setMark(id: number, goingOn: boolean | null): void {
    this.loaded.value.update(
      (l) =>
        l && {
          ...l,
          change: {
            ...l.change,
            students: l.change.students.map((s) => (s.id === id ? { ...s, going_on: goingOn } : s)),
          },
        },
    );
  }

  private async load(): Promise<Loaded> {
    const change = await this.api.load();
    const id = change.next?.id;
    if (!id) return { change, classes: [], requests: 0 };
    const [overview, requests] = await Promise.all([
      this.enrolmentsApi.termOverview(id),
      this.couples.requests(),
    ]);
    return {
      change,
      classes: overview.classes,
      requests: requests.data.filter((r) => r.term.id === id).length,
    };
  }
}
