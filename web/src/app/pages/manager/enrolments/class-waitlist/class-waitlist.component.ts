import { Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ClassWithCounts, DanceRole, Student, WaitlistEntry } from '../../../../core/school.model';
import { WaitlistApiService } from '../../../../core/waitlist-api.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatInstant } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { ROLES } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { StudentSearchComponent } from '../../../../shared/student-search/student-search.component';
import { UI } from '../../../../shared/ui.imports';
import { usualRole } from '../../../../shared/usual-role.utils';
import {
  PlaceDialogComponent,
  PlaceDialogData,
  Placed,
} from './place-dialog/place-dialog.component';
import { placeLabel, termsFor } from './waitlist-places.utils';

/**
 * Who waits for a place in one class, whoever came first at the top, under
 * its roster. A manager gives the place to whoever they choose, takes someone
 * off the list, or puts a student on it. The list is of the class, not of a
 * term: it says where there are places, this term and the next.
 */
@Component({
  selector: 'app-class-waitlist',
  imports: [UI, FORM, RouterLink, StudentSearchComponent],
  templateUrl: './class-waitlist.component.html',
  styleUrl: './class-waitlist.component.scss',
})
export class ClassWaitlistComponent {
  readonly danceClass = input.required<ClassWithCounts>();
  readonly students = input.required<Student[]>();
  /** Bumped by the page when enrolments changed elsewhere. */
  readonly version = input(0);
  /** Emitted after any change: a place given is a student more in the class. */
  readonly changed = output<void>();

  private readonly api = inject(WaitlistApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  protected readonly action = actionRunner(() => this.list.reload());

  /** Again when someone joins or leaves the class, or changes role: they may have been on the list, or leave a place. */
  protected readonly list = loader(
    () => {
      const c = this.danceClass();
      const { leader, follower, both, total } = c.counts;
      return [c.id, c.waiting, c.expected, leader, follower, both, total, this.version()].join(':');
    },
    () => this.api.list(this.danceClass().id),
    { keep: true },
  );
  protected readonly entries = computed<WaitlistEntry[]>(() => this.list.value()?.data ?? []);
  /** Where each one can get a place. */
  protected readonly terms = computed(
    () => new Map(this.entries().map((e) => [e.id, termsFor(e, this.list.value()!.terms)])),
  );
  protected readonly titleId = computed(() => `waitlist-${this.danceClass().id}`);
  protected readonly placesText = computed(() => {
    this.language.current();
    return (this.list.value()?.terms ?? []).map((t) => placeLabel(t, this.translate)).join(' · ');
  });

  protected readonly partnered = computed(() => this.danceClass().discipline.partnered);
  protected readonly roleOptions = keyedOptions(ROLES, 'roles.');
  protected readonly adding = signal(false);
  protected readonly chosen = signal<Student | null>(null);
  protected readonly addModel = linkedSignal<{ role: DanceRole | null }>(() => {
    const student = this.chosen();
    return { role: student && usualRole(student, this.danceClass().discipline.id) };
  });
  protected readonly addForm = form(this.addModel, {
    submission: { action: async () => void (await this.add()) },
  });
  /** Active students who are not on it; the API says so when one has a place already. */
  protected readonly candidates = computed(() => {
    const waiting = new Set(this.entries().map((e) => e.student.id));
    return this.students().filter((s) => s.active && !waiting.has(s.id));
  });

  protected day(since: string): string {
    return formatInstant(since, this.language.current(), this.clock.timezone(), {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  protected toggleAdding(): void {
    this.adding.update((on) => !on);
    this.chosen.set(null);
  }

  private async add(): Promise<void> {
    const entry = {
      user_id: this.chosen()!.id,
      role: this.partnered() ? this.addModel().role : null,
    };
    if (await this.change(() => this.api.add(this.danceClass().id, entry), 'waitlist.added'))
      this.toggleAdding();
  }

  protected async give(entry: WaitlistEntry): Promise<void> {
    const data: PlaceDialogData = {
      entry,
      danceClass: this.danceClass(),
      terms: this.terms().get(entry.id)!,
    };
    const placed = await this.dialogs.open<Placed>(PlaceDialogComponent, data);
    if (!placed) {
      // Refused because the list had changed, maybe.
      await this.list.reload();
      return;
    }
    const { emails } = placed;
    if (emails && !emails.mail_configured && !emails.sent)
      this.notify.error(null, 'waitlist.givenMailOff');
    else this.notify.success(emails?.sent ? 'waitlist.givenTold' : 'waitlist.given');
    this.changed.emit();
  }

  protected async remove(entry: WaitlistEntry): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: this.translate.instant('waitlist.removeTitle', { name: entry.student.name }),
      message: 'waitlist.removeHelp',
      confirm: 'waitlist.remove',
      tone: 'danger',
    });
    if (sure) await this.change(() => this.api.remove(entry.id), 'waitlist.removed');
  }

  private async change(what: () => Promise<unknown>, done: string): Promise<boolean> {
    const worked = await this.action.run(what, done);
    if (worked) this.changed.emit();
    return worked;
  }
}
