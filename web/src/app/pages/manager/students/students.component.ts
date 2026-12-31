import {
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { AddressService } from '../../../core/address.service';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { SessionService } from '../../../core/session.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { Discipline, Student, Term } from '../../../core/school.model';
import { DialogService } from '../../../shared/dialog.service';
import { openForm } from '../../../shared/form-dialog/form-dialog.component';
import { loader } from '../../../shared/loader.utils';
import { UI } from '../../../shared/ui.imports';
import { PaginationComponent } from '../../../shared/ui/pagination/pagination.component';
import { pageCount } from '../../../shared/ui/pagination/pagination.utils';
import { disciplineBadges } from './discipline-badges/discipline-badges.utils';
import { ImportDialogComponent } from './import-dialog/import-dialog.component';
import { STUDENT_FIELDS } from './student-fields.config';
import { StudentsActionsComponent } from './students-actions/students-actions.component';
import { StudentsCardsComponent } from './students-cards/students-cards.component';
import * as list from './students-list.utils';
import { StudentsTableComponent } from './students-table/students-table.component';
import { StudentsToolbarComponent } from './students-toolbar/students-toolbar.component';
import { searchPeople } from '../../../shared/people-search.utils';

/** Rows on a page: a school's whole list can run to hundreds. */
export const PAGE_SIZE = 25;

/**
 * All students, a page at a time, searchable and filtered by term,
 * discipline and tab (enrolled, no classes, not renewed, not invited,
 * pending invitation, inactive). The figures are for one term, the current one
 * unless another is chosen: pick next term and "No classes" shows who has
 * not signed up yet, "Not renewed" those of them who danced until the end
 * of this one. From 1024 px they are a sortable table with a box to tick
 * each row; on smaller screens, a list. The actions (a reminder to sign
 * up, invitations, a spreadsheet) take the rows ticked, or else
 * every row the filters show.
 *
 * The view lives in the address (?filter=, term, disciplines, sort, page, q),
 * so Back from a student comes back to it, and Today can link to a tab.
 */
@Component({
  selector: 'app-students-page',
  imports: [
    UI,
    HlmTabsImports,
    StudentsToolbarComponent,
    StudentsActionsComponent,
    StudentsTableComponent,
    StudentsCardsComponent,
    PaginationComponent,
  ],
  templateUrl: './students.component.html',
  styleUrl: './students.component.scss',
})
export class StudentsComponent implements OnInit {
  private readonly studentsApi = inject(StudentsApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly session = inject(SessionService);
  private readonly notify = inject(NotifyService);
  private readonly address = inject(AddressService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);

  /* From the address, e.g. ?filter=pending from Today's "Needs attention". */
  readonly filter = input<string>();
  readonly term = input<string>();
  readonly disciplines = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();
  readonly q = input<string>();

  /* The view: follows the address, and changes it when the manager changes it. */
  protected readonly active = linkedSignal(() => list.parseFilter(this.filter()));
  /** The term chosen; null for the current one. */
  protected readonly termId = linkedSignal(() => list.parseId(this.term()));
  protected readonly disciplineIds = linkedSignal(() => list.parseIds(this.disciplines()));
  protected readonly order = linkedSignal(() => list.parseSort(this.sort()));
  protected readonly pageNumber = linkedSignal(() => list.parseId(this.page()) ?? 1);
  /** The search: the box's text once typing pauses. */
  protected readonly query = linkedSignal(() => this.q() ?? '');
  /** The rows ticked for the actions, by id. */
  protected readonly selected = signal<ReadonlySet<number>>(new Set());

  protected readonly pageSize = PAGE_SIZE;
  protected readonly terms = signal<Term[]>([]);
  protected readonly schoolDisciplines = signal<Discipline[]>([]);
  /** Asked again for a new term; the old rows stay meanwhile, dimmed. */
  protected readonly list = loader(
    () => this.termId() ?? 'current',
    () => this.studentsApi.list(this.termId() ?? undefined),
    { keep: true },
  );
  /** Those the search finds; the tabs count only them. */
  protected readonly students = computed(() =>
    searchPeople(this.list.value()?.data ?? [], this.query()),
  );
  private readonly answer = computed(() => this.list.value() ?? null);
  private readonly top = viewChild<ElementRef<HTMLElement>>('top');

  protected readonly termName = computed(() => this.answer()?.term?.name ?? '—');
  protected readonly listTerm = computed(
    () => this.terms().find((t) => t.id === this.answer()?.term?.id) ?? null,
  );
  protected readonly previousTerm = computed(() => this.answer()?.previous_term?.name ?? null);
  protected readonly filters = computed(() =>
    list.visibleFilters(
      !!this.previousTerm(),
      this.active() === 'notInvited' || this.counts().notInvited > 0,
    ),
  );
  /** The tab on screen: the one chosen, or all of them when the term shown doesn't have it. */
  protected readonly tab = computed(() =>
    this.filters().includes(this.active()) ? this.active() : 'all',
  );
  protected readonly termOptions = computed(() =>
    list.termOptions(this.terms(), this.answer()?.current_term?.id),
  );
  /** The term the select shows: the one chosen, else the current one. */
  protected readonly shownTermId = computed(
    () => this.termId() ?? this.answer()?.current_term?.id ?? null,
  );
  protected readonly disciplineOptions = computed(() =>
    list.disciplineOptions(this.schoolDisciplines(), this.students(), this.disciplineIds()),
  );
  protected readonly badges = computed(() => disciplineBadges(this.schoolDisciplines()));

  protected readonly counts = computed(() => list.tabCounts(this.students(), this.disciplineIds()));
  protected readonly shown = computed(() =>
    list.sortStudents(
      list.filterStudents(this.students(), this.disciplineIds(), this.tab()),
      this.order(),
      this.language.current(),
    ),
  );
  protected readonly selectedRows = computed(() =>
    this.shown().filter((s) => this.selected().has(s.id)),
  );
  private readonly currentPage = computed(() =>
    Math.min(this.pageNumber(), pageCount(this.shown().length, PAGE_SIZE)),
  );
  protected readonly rows = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.shown().slice(start, start + PAGE_SIZE);
  });
  protected readonly filtered = computed(
    () =>
      !!this.query().trim() ||
      this.tab() !== 'all' ||
      this.termId() !== null ||
      this.disciplineIds().length > 0,
  );

  ngOnInit(): void {
    void this.loadChoices();
  }

  protected setFilter(value: unknown): void {
    this.active.set(list.parseFilter(value as string));
    this.changed();
  }

  protected setTerm(id: number | null): void {
    this.termId.set(id === this.answer()?.current_term?.id ? null : id);
    this.changed();
  }

  protected setDisciplines(ids: number[]): void {
    this.disciplineIds.set(ids);
    this.changed();
  }

  protected setSort(sort: list.StudentSort): void {
    this.order.set(sort);
    this.changed();
  }

  protected setPage(page: number): void {
    this.pageNumber.set(page);
    this.writeAddress();
    const top = this.top()?.nativeElement;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView?.({ block: 'start' });
  }

  protected clearFilters(): void {
    this.query.set('');
    this.active.set('all');
    this.termId.set(null);
    this.disciplineIds.set([]);
    this.changed();
  }

  protected clearSelection(): void {
    this.selected.set(new Set());
  }

  protected setQuery(text: string): void {
    // Typing paused just after a student was clicked: writing the address now
    // would cancel the way to their page.
    if (this.leaving()) return;
    this.query.set(text);
    this.changed();
  }

  /** Whether the app is on its way to another page. */
  private leaving(): boolean {
    const path = (url: string) => url.split('?')[0];
    const to = this.router.currentNavigation()?.extractedUrl.toString();
    return to !== undefined && path(to) !== path(this.router.url);
  }

  /** A new view starts on its first page, with nothing ticked. */
  private changed(): void {
    this.pageNumber.set(1);
    this.selected.set(new Set());
    this.writeAddress();
  }

  private writeAddress(): void {
    const ids = this.disciplineIds();
    this.address.write({
      filter: this.active() === 'all' ? null : this.active(),
      term: this.termId(),
      disciplines: ids.length ? ids.join(',') : null,
      sort: list.sortParam(this.order()),
      page: this.pageNumber() > 1 ? this.pageNumber() : null,
      q: this.query().trim() || null,
    });
  }

  /** The terms and disciplines for the filters. */
  private async loadChoices(): Promise<void> {
    try {
      const [terms, disciplines] = await Promise.all([
        this.setupApi.terms(),
        this.setupApi.disciplines(),
      ]);
      this.terms.set(terms);
      this.schoolDisciplines.set(disciplines);
    } catch (err) {
      this.notify.error(err);
    }
  }

  /** Bring in students from a spreadsheet saved as CSV. */
  async import(): Promise<void> {
    if (this.session.demo()) return this.notify.info('demo.noNewPeople');
    await this.dialogs.open(ImportDialogComponent, {}, 'lg');
    // However it was closed: the students it added are already in the school.
    await this.list.reload();
  }

  async add(): Promise<void> {
    if (this.session.demo()) return this.notify.info('demo.noNewPeople');
    let created: Student | undefined;
    const ok = await openForm(this.dialogs, {
      title: 'students.add',
      fields: [
        ...STUDENT_FIELDS,
        { key: 'invite', label: 'students.sendInvite', type: 'checkbox' },
      ],
      value: { invite: true, locale: null },
      save: async (v: Partial<Student> & { invite: boolean }) => {
        const res = await this.studentsApi.create(v);
        created = res.data;
        if (res.invitation_sent === true) this.notify.success('students.inviteSent');
        if (res.invitation_sent === false) this.notify.failed('students.inviteFailed');
      },
    });
    if (ok && created) await this.router.navigate(['/manager/students', created.id]);
  }
}
