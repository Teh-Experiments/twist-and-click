import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { DialogService } from '../../../shared/dialog.service';
import { FORM } from '../../../shared/form.imports';
import { UI } from '../../../shared/ui.imports';
import { BalanceBarComponent } from '../../../shared/ui/balance-bar/balance-bar.component';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../core/enrolments-api.service';
import { ClassWithCounts, RenewalResult, Student, Term } from '../../../core/school.model';
import { loader } from '../../../shared/loader.utils';
import { scrollToWhileLoading } from '../../../shared/scroll-to.utils';
import { addMinutes, weekdayNames } from '../../../shared/dates.utils';
import { countKey, currentTerm } from '../../../shared/labels.utils';
import { ClassWaitlistComponent } from './class-waitlist/class-waitlist.component';
import { EnrolmentsService, RoleGap } from './enrolments.service';
import { isFull, placesText } from './full-class/full-class.utils';
import { PartnerRequestsComponent } from '../partner-requests/partner-requests.component';
import { RenewDialogComponent, RenewDialogData } from './renew-dialog/renew-dialog.component';
import { RoomFinderComponent } from './room-finder/room-finder.component';
import { RoomSearch } from './room-finder/room-finder.utils';
import { RosterComponent } from './roster/roster.component';
import { showSkipped } from './skipped-dialog/skipped-dialog.component';
import { SchoolClockService } from '../../../core/school-clock.service';
import { optionsFrom } from '../../../shared/forms/select/select.utils';

/**
 * Enrolments for one term: every class with its numbers per role, and its
 * roster and waiting list, by weekday or, while finding a place, by how well they suit.
 */
@Component({
  selector: 'app-enrolments-page',
  imports: [
    UI,
    FORM,
    RouterLink,
    RosterComponent,
    ClassWaitlistComponent,
    PartnerRequestsComponent,
    RoomFinderComponent,
    BalanceBarComponent,
    HlmSwitchImports,
  ],
  templateUrl: './enrolments.component.html',
  styleUrl: './enrolments.component.scss',
})
export class EnrolmentsComponent {
  private readonly setupApi = inject(SetupApiService);
  private readonly studentsApi = inject(StudentsApiService);
  private readonly enrolmentsApi = inject(EnrolmentsApiService);
  private readonly clock = inject(SchoolClockService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly enrolments = inject(EnrolmentsService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** From ?inTerm= and ?openClass=: the term to show and the class to open, when a link names them. */
  readonly inTerm = input<string>();
  readonly openClass = input<string>();

  protected readonly setup = loader(async () => {
    const [terms, students] = await Promise.all([this.setupApi.terms(), this.studentsApi.list()]);
    return { terms, students: students.data };
  });
  protected readonly terms = computed<Term[]>(() => this.setup.value()?.terms ?? []);
  /** The one a link names, or the current one, until another is chosen. */
  protected readonly termId = linkedSignal<number | null>(() => {
    const asked = this.terms().find((t) => t.id === Number(this.inTerm()));
    return (asked ?? currentTerm(this.terms(), this.clock.today()))?.id ?? null;
  });
  /** The classes of that term with who is in them; null while there is no term. */
  protected readonly overview = loader(
    () => this.termId(),
    async (id) => (id ? (await this.enrolmentsApi.termOverview(id)).classes : null),
    { keep: true },
  );
  protected readonly termOptions = computed(() =>
    optionsFrom(
      this.terms(),
      (t) => t.id,
      (t) => t.name,
    ),
  );
  protected readonly term = computed(() => this.terms().find((t) => t.id === this.termId()));
  protected readonly classes = computed<ClassWithCounts[]>(() => this.overview.value() ?? []);
  protected readonly students = computed<Student[]>(() => this.setup.value()?.students ?? []);
  protected readonly failed = computed(() => this.setup.failed() || this.overview.failed());
  /** Panels opened at least once; their roster stays loaded. */
  protected opened = new Set<number>();
  /** How often each class opened has changed: its roster and waiting list load again with the number. */
  private readonly versions = signal<Record<number, number>>({});

  protected readonly countKey = countKey;
  protected readonly places = placesText;
  protected readonly full = isFull;
  protected readonly onlyUnbalanced = signal(false);
  protected readonly onlyWaited = signal(false);
  protected readonly waitedCount = computed(() => this.classes().filter((c) => c.waiting).length);
  /** Nobody waits for a term that is over. */
  protected readonly termOver = computed(() => (this.term()?.ends_on ?? '') < this.clock.today());
  /** Classes whose roster is shown now. */
  private readonly expanded = signal<Set<number>>(new Set());

  protected readonly unbalancedCount = computed(
    () => this.classes().filter((c) => this.gap(c) || this.withoutRole(c)).length,
  );

  /** The level and role of a student someone asks about. */
  protected readonly search = signal<RoomSearch>({ levelId: null, role: null });
  protected readonly searching = computed(() => !!this.search().levelId || !!this.search().role);
  protected readonly weekdays = computed(() => weekdayNames(this.language.current()));

  protected readonly groups = computed(() =>
    this.searching()
      ? this.enrolments.byFit(this.classes(), this.search())
      : this.enrolments.byWeekday(
          this.classes(),
          { unbalanced: this.onlyUnbalanced(), waited: this.onlyWaited() },
          this.language.current(),
        ),
  );

  /** Which role is short, and by how many, counting students who dance both roles as flexible. */
  protected gap(c: ClassWithCounts): RoleGap | null {
    return this.enrolments.gap(c);
  }

  protected withoutRole(c: ClassWithCounts): number {
    return this.enrolments.withoutRole(c);
  }

  protected isOpen(id: number): boolean {
    return this.expanded().has(id);
  }

  protected pickTerm(id: number | null): void {
    if (!id || id === this.termId()) return;
    this.termId.set(id);
    const current = currentTerm(this.terms(), this.clock.today())?.id;
    this.writeAddress({ inTerm: id === current ? null : id, openClass: null });
  }

  /** The term and the last class opened, so coming back from a student finds them. */
  private writeAddress(queryParams: { inTerm?: number | null; openClass: number | null }): void {
    void this.router.navigate([], {
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected toggle(id: number): void {
    this.writeAddress({ openClass: this.isOpen(id) ? null : id });
    this.opened.add(id);
    this.expanded.update((set) => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  constructor() {
    const arriving = effect(() => {
      if (!this.overview.value()) return;
      arriving.destroy();
      untracked(() => this.openAsked());
    });
  }

  protected retry(): void {
    void this.setup.reload();
    void this.overview.reload();
  }

  /** Opens the class a link names, and brings it into view once it is drawn. */
  private openAsked(): void {
    const id = Number(this.openClass());
    if (!this.classes().some((c) => c.id === id)) return;
    this.toggle(id);
    afterNextRender(
      () => scrollToWhileLoading(this.host.nativeElement.querySelector(`#class-${id}`)!),
      { injector: this.injector },
    );
  }

  protected version(id: number): number {
    return this.versions()[id] ?? 0;
  }

  /** After any change to these classes, by default all: loads their lists again, and the numbers. */
  protected async refresh(ids: Iterable<number> = this.opened): Promise<void> {
    this.versions.update((v) => {
      const next = { ...v };
      for (const id of ids) next[id] = (next[id] ?? 0) + 1;
      return next;
    });
    await this.overview.reload();
  }

  protected end(c: ClassWithCounts): string {
    return addMinutes(c.starts_at, c.duration_minutes);
  }

  async renew(): Promise<void> {
    const target = this.term()!;
    const others = this.terms().filter((t) => t.id !== target.id);
    const data: RenewDialogData = { target, others };
    const result = await this.dialogs.open<RenewalResult>(RenewDialogComponent, data, 'lg');
    if (!result) return;
    const { created, skipped } = result;
    if (created || !skipped.length)
      this.notify.success(countKey('enrolments.renewed', created), { n: created });
    await this.refresh();
    await showSkipped(this.dialogs, skipped);
  }
}
