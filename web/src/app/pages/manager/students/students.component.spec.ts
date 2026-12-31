import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Navigation, Router } from '@angular/router';
import { SetupApiService } from '../../../core/setup-api.service';
import { SessionService } from '../../../core/session.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { discipline, student, term, studentList } from '../../../../testing/fixtures';
import {
  choose,
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockServices,
  optionsOf,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../../testing/providers';
import { ImportDialogComponent } from './import-dialog/import-dialog.component';
import { StudentsActionsComponent } from './students-actions/students-actions.component';
import { StudentsComponent } from './students.component';

describe('StudentsComponent', () => {
  const list = [
    student({ discipline_ids: [1], enrolments_count: 2 }),
    student({ id: 21, name: 'Iván Sanz', invitation_pending: true, phone: '600 000 000' }),
    student({ id: 22, name: 'Noa Prieto', enrolments_count: 0 }),
    student({ id: 23, name: 'Old Student', active: false, enrolments_count: 0 }),
    student({ id: 24, name: 'Bea Gil', enrolments_count: 1, discipline_ids: [2, 3] }),
  ];
  const meta = { current_term: { id: 7, name: 'Autumn' }, term: { id: 7, name: 'Autumn' } };
  const answer = (data = list, over = {}) => studentList(data, { ...meta, ...over });

  async function render(
    params: Record<string, string> = {},
    dialogs = formDialogs(),
    students = vi.fn().mockResolvedValue(answer()),
  ) {
    const api = mockServices([SetupApiService, StudentsApiService], {
      list: students,
      terms: [term({ id: 8, name: 'Winter' }), term({ id: 7, name: 'Autumn' })],
      disciplines: [
        discipline({ id: 1, name: 'Balboa' }),
        discipline({ id: 2, name: 'Lindy hop' }),
        discipline({ id: 3, name: 'Shag', active: false }),
        discipline({ id: 4, name: 'Old style', active: false }),
      ],
      create: { data: student({ id: 30 }), invitation_sent: true },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentsComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(StudentsComponent);
    for (const [k, v] of Object.entries(params)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const names = () =>
      [...el.querySelectorAll('ul li .font-medium')].map((n) => textOf(n as HTMLElement));
    const lastParams = () =>
      (navigate.mock.lastCall![1] as { queryParams: Record<string, unknown> }).queryParams;
    return { fixture, el, api: api.mock, notify: notify.mock, navigate, names, lastParams };
  }

  it('lists every student with their initials, disciplines and the term', async () => {
    const { el, api } = await render();
    const text = textOf(el);
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('Old Student');
    expect(text).toContain('ER');
    expect(text).toContain('students.classesIn');
    expect(text).toContain('count.classes.other');
    expect(el.querySelector('ul [data-slot="discipline-badge"]')!.textContent).toContain('BA');
    expect(api.list).toHaveBeenCalledWith(undefined);
  });

  it('shows a page at a time, starting over on the first page when the view changes', async () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      student({ id: 100 + i, name: `Student ${String(i).padStart(3, '0')}`, enrolments_count: 0 }),
    );
    const { el, fixture, names, lastParams } = await render(
      {},
      formDialogs(),
      vi.fn().mockResolvedValue(answer(many)),
    );
    expect(names().length).toBe(25);
    expect(el.querySelectorAll('tbody tr').length).toBe(25);
    expect(textOf(el)).toContain('pagination.range');

    el.querySelector<HTMLButtonElement>('[aria-label="pagination.next"]')!.click();
    await settle(fixture);
    expect(names()[0]).toBe('Student 025');
    expect(lastParams()['page']).toBe(2);

    clickButton(el, 'students.filters.noClasses');
    await settle(fixture);
    expect(names()[0]).toBe('Student 000');
    expect(lastParams()).toEqual({
      filter: 'noClasses',
      term: null,
      disciplines: null,
      sort: null,
      page: null,
      q: null,
    });
  });

  it('comes back to the top of the list when it is out of sight', async () => {
    const many = Array.from({ length: 30 }, (_, i) => student({ id: 100 + i, name: `S${i}` }));
    const { el, fixture } = await render(
      {},
      formDialogs(),
      vi.fn().mockResolvedValue(answer(many)),
    );
    const top = el.querySelector<HTMLElement>('.scroll-mt-4')!;
    top.scrollIntoView = vi.fn();
    vi.spyOn(top, 'getBoundingClientRect').mockReturnValue({ top: -400 } as DOMRect);
    el.querySelector<HTMLButtonElement>('[aria-label="pagination.next"]')!.click();
    await settle(fixture);
    expect(top.scrollIntoView).toHaveBeenCalledWith({ block: 'start' });
  });

  it('starts from the tab in the address and changes it', async () => {
    const { fixture, el, lastParams } = await render({ filter: 'pending' });
    expect(textOf(el)).toContain('Iván Sanz');
    expect(textOf(el)).not.toContain('Eva Ruiz');
    clickButton(el, 'students.filters.enrolled');
    await settle(fixture);
    expect(textOf(el)).toContain('Bea Gil');
    expect(textOf(el)).not.toContain('Noa Prieto');
    expect(lastParams()['filter']).toBe('enrolled');
    clickButton(el, 'students.filters.inactive');
    await settle(fixture);
    expect(textOf(el)).toContain('Old Student');
    clickButton(el, 'students.filters.all');
    await settle(fixture);
    expect(lastParams()['filter']).toBeNull();
  });

  it('treats an unknown tab as all', async () => {
    const { fixture, el } = await render({ filter: 'nope' });
    expect(textOf(el)).toContain('Eva Ruiz');
    (fixture.componentInstance as unknown as { setFilter(v: unknown): void }).setFilter(undefined);
    await settle(fixture);
    expect(textOf(el)).toContain('Old Student');
  });

  it('shows another term, marking the current one, and goes back to it', async () => {
    const { fixture, el, api, lastParams } = await render();
    expect(optionsOf(el, '#students-term')).toEqual(['Winter', 'students.currentTerm']);
    api.list.mockResolvedValue(answer(list, { term: { id: 8, name: 'Winter' } }));
    choose(el, '#students-term', 'Winter');
    await settle(fixture);
    expect(api.list).toHaveBeenLastCalledWith(8);
    expect(lastParams()['term']).toBe(8);
    expect(textOf(el)).toContain('students.clearFilters');

    choose(el, '#students-term', 'students.currentTerm');
    await settle(fixture);
    expect(api.list).toHaveBeenLastCalledWith(undefined);
    expect(lastParams()['term']).toBeNull();
  });

  it('filters by disciplines, offering the active ones and those still taken', async () => {
    const { fixture, el, names, lastParams } = await render();
    expect(optionsOf(el, '#students-disciplines')).toEqual(['Balboa', 'Lindy hop', 'Shag']);
    choose(el, '#students-disciplines', 'Shag');
    await settle(fixture);
    expect(names()).toEqual(['Bea Gil']);
    expect(lastParams()['disciplines']).toBe('3');
    expect(textOf(el)).toContain('students.filters.enrolled');
    choose(el, '#students-disciplines', 'Balboa');
    await settle(fixture);
    expect(names()).toEqual(['Eva Ruiz', 'Bea Gil']);
    expect(lastParams()['disciplines']).toBe('1,3');
  });

  it('starts from the whole view in the address, and clears it', async () => {
    const { fixture, el, api, names, lastParams } = await render({
      term: '8',
      disciplines: '2,4',
      sort: 'name-desc',
      q: 'a',
    });
    expect(api.list).toHaveBeenCalledWith(8);
    expect(el.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('a');
    expect(names()).toEqual(['Bea Gil']);
    expect(optionsOf(el, '#students-disciplines')).toContain('Old style');

    clickButton(el, 'students.clearFilters');
    await settle(fixture);
    expect(api.list).toHaveBeenLastCalledWith(undefined);
    expect(lastParams()).toEqual({
      filter: null,
      term: null,
      disciplines: null,
      sort: 'name-desc',
      page: null,
      q: null,
    });
    expect(names()[0]).toBe('Old Student');
    expect(textOf(el)).not.toContain('students.clearFilters');
  });

  it('shows who has not renewed since the term before, by the disciplines they took then', async () => {
    const renewal = [
      student({ id: 30, name: 'Was Balboa', enrolments_count: 0, previous_discipline_ids: [1] }),
      student({ id: 31, name: 'Was Lindy', enrolments_count: 0, previous_discipline_ids: [2] }),
      student({ id: 32, name: 'Stayed', discipline_ids: [1], previous_discipline_ids: [1] }),
    ];
    const { fixture, el, names } = await render(
      { filter: 'notRenewed' },
      formDialogs(),
      vi.fn().mockResolvedValue(answer(renewal, { previous_term: { id: 6, name: 'Summer' } })),
    );
    expect(names()).toEqual(['Was Balboa', 'Was Lindy']);
    expect(el.querySelector('ul [data-slot="discipline-badge"]')!.classList).toContain(
      'opacity-50',
    );
    choose(el, '#students-disciplines', 'Lindy hop');
    await settle(fixture);
    expect(names()).toEqual(['Was Lindy']);
  });

  it('hides the not renewed tab when the term has none before it', async () => {
    const { el } = await render();
    expect(textOf(el)).not.toContain('students.filters.notRenewed');
  });

  it('ticks rows for the actions, and unticks them when the view changes', async () => {
    const { fixture, el } = await render();
    const actions = () =>
      fixture.debugElement.query(By.directive(StudentsActionsComponent))
        .nativeElement as HTMLElement;
    el.querySelectorAll<HTMLButtonElement>('tbody button[role="checkbox"]')[0].click();
    await settle(fixture);
    expect(textOf(actions())).toContain('students.selectedCount.one');
    clickButton(el, 'students.filters.enrolled');
    await settle(fixture);
    expect(textOf(actions())).not.toContain('students.selectedCount');

    el.querySelectorAll<HTMLButtonElement>('tbody button[role="checkbox"]')[0].click();
    await settle(fixture);
    clickButton(actions(), 'students.clearSelection');
    await settle(fixture);
    expect(textOf(actions())).not.toContain('students.selectedCount');
  });

  it('reloads the list once invitations have gone out', async () => {
    const { fixture, api } = await render();
    const actions = fixture.debugElement.query(By.directive(StudentsActionsComponent));
    (actions.componentInstance as StudentsActionsComponent).changed.emit();
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('sorts the whole list from the table headings', async () => {
    const { fixture, el, names, lastParams } = await render();
    el.querySelector<HTMLButtonElement>('thead th:nth-child(2) button')!.click();
    await settle(fixture);
    expect(names()[0]).toBe('Bea Gil');
    expect(lastParams()['sort']).toBe('name-asc');
  });

  it('shows the search the address brings, as on Back', async () => {
    const { fixture, el } = await render({ q: 'eva' });
    fixture.componentRef.setInput('q', undefined);
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
  });

  it('keeps the answer of the last request when an older one arrives late', async () => {
    let late!: (v: unknown) => void;
    const students = vi
      .fn()
      .mockResolvedValueOnce(answer())
      .mockReturnValueOnce(new Promise((r) => (late = r)))
      .mockResolvedValueOnce(answer([student({ id: 40, name: 'Newest' })]));
    const { fixture, el } = await render({}, formDialogs(), students);
    for (const id of ['8', '9']) {
      fixture.componentRef.setInput('term', id);
      await settle(fixture);
    }
    late(answer([student({ id: 41, name: 'Stale' })]));
    await settle(fixture);
    expect(textOf(el)).toContain('Newest');
    expect(textOf(el)).not.toContain('Stale');
  });

  it('imports from a spreadsheet and reloads however the dialog is closed', async () => {
    const dialogs = mockDialogs(true, false);
    const { fixture, el, api } = await render({}, dialogs);
    clickButton(el, 'import.button');
    await settle(fixture);
    expect(dialogs.mock.open).toHaveBeenCalledWith(ImportDialogComponent, {}, 'lg');
    expect(api.list).toHaveBeenCalledTimes(2);
    clickButton(el, 'import.button');
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('adds and imports nobody in the public demo, and says so', async () => {
    const dialogs = mockDialogs();
    const { el, notify } = await render({}, dialogs);
    TestBed.inject(SessionService).demo.set(true);
    clickButton(el, 'students.add');
    clickButton(el, 'import.button');
    expect(notify.info.mock.calls).toEqual([['demo.noNewPeople'], ['demo.noNewPeople']]);
    expect(dialogs.mock.open).not.toHaveBeenCalled();
  });

  it('searches as the manager types, after a short pause', async () => {
    const { fixture, el, api, names, lastParams } = await render();
    vi.useFakeTimers();
    const box = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    box.value = 'e';
    box.dispatchEvent(new Event('input'));
    box.value = ' IVAN ';
    box.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);
    vi.useRealTimers();
    await settle(fixture);
    expect(names()).toEqual(['Iván Sanz']);
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(lastParams()['q']).toBe('IVAN');
  });

  it('drops a search that goes out while a student clicked is opening', async () => {
    const { fixture, el, names, navigate } = await render();
    const router = TestBed.inject(Router);
    const going = vi.spyOn(router, 'currentNavigation');
    const searchWhileGoingTo = async (url: string, text: string) => {
      going.mockReturnValue({ extractedUrl: router.parseUrl(url) } as Navigation);
      vi.useFakeTimers();
      const box = el.querySelector<HTMLInputElement>('input[type="search"]')!;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      vi.advanceTimersByTime(300);
      vi.useRealTimers();
      await settle(fixture);
    };
    await searchWhileGoingTo('/manager/students/21', 'iv');
    expect(navigate).not.toHaveBeenCalled();
    expect(names().length).toBe(5);

    // The page's own address on its way does not stop the next search.
    await searchWhileGoingTo(router.url + '?q=iv', 'iván');
    expect(names()).toEqual(['Iván Sanz']);
  });

  it('says when nothing matches, or when there are no students yet', async () => {
    const empty = vi.fn().mockResolvedValue(answer([], { current_term: null, term: null }));
    const { el } = await render({}, formDialogs(), empty);
    expect(textOf(el)).toContain('students.empty');
    TestBed.resetTestingModule();
    const filtered = await render({ filter: 'pending' }, formDialogs(), empty);
    expect(textOf(filtered.el)).toContain('students.noMatch');
  });

  it('adds a student, sends the invitation and opens their page', async () => {
    const { fixture, el, api, notify, navigate } = await render(
      {},
      formDialogs({ name: 'Ana', invite: true }),
    );
    clickButton(el, 'students.add');
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith({ name: 'Ana', invite: true });
    expect(notify.success).toHaveBeenCalledWith('students.inviteSent');
    expect(navigate).toHaveBeenCalledWith(['/manager/students', 30]);
  });

  it('says when the invitation could not be sent', async () => {
    const { fixture, api, notify } = await render({}, formDialogs({ name: 'Ana' }));
    api.create.mockResolvedValue({ data: student({ id: 31 }), invitation_sent: false });
    await fixture.componentInstance.add();
    expect(notify.failed).toHaveBeenCalledWith('students.inviteFailed');
  });

  it('shows everyone in a term with none before it, whatever tab was open', async () => {
    const before = answer([student({ name: 'Was Here', previous_discipline_ids: [1] })], {
      previous_term: { id: 6, name: 'Summer' },
    });
    const first = answer([student({ name: 'First Ever', enrolments_count: 1 })]);
    const { fixture, el, names } = await render(
      { filter: 'notRenewed' },
      formDialogs(),
      vi.fn((termId?: number) => Promise.resolve(termId === 8 ? first : before)),
    );
    expect(el.querySelector('[role=tab][aria-selected=true]')!.textContent).toContain(
      'students.filters.notRenewed',
    );
    choose(el, '#students-term', 'Winter');
    await settle(fixture);
    expect(names()).toEqual(['First Ever']);
    expect(el.querySelector('[role=tab][aria-selected=true]')!.textContent).toContain(
      'students.filters.all',
    );
  });

  it('stays on the list when adding is cancelled', async () => {
    const { fixture, navigate } = await render({}, formDialogs(undefined));
    await fixture.componentInstance.add();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('counts nobody in the tabs until the students have come', async () => {
    const { promise, resolve } = later<unknown>();
    const { el, fixture } = await render({}, formDialogs(), vi.fn().mockReturnValue(promise));
    const tabs = () => [...el.querySelectorAll<HTMLElement>('[role=tab]')].map(textOf).join();
    expect(tabs()).not.toMatch(/\d/);
    resolve(answer());
    await settle(fixture);
    expect(tabs()).toMatch(/\d/);
  });

  it('does not take a failed load for an empty school', async () => {
    const { el } = await render({}, formDialogs(), vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('students.empty');
  });

  it('reports filters that could not be loaded', async () => {
    const notify = mockNotify();
    const api = mockServices([SetupApiService, StudentsApiService], {
      list: answer(),
      terms: vi.fn().mockRejectedValue(new Error('x')),
      disciplines: [],
    });
    TestBed.configureTestingModule({
      imports: [StudentsComponent],
      providers: [provideTestApp(), api.provider, notify.provider, formDialogs().provider],
    });
    const fixture = TestBed.createComponent(StudentsComponent);
    fixture.detectChanges();
    await settle(fixture);
    expect(notify.mock.error).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('#students-term')).toBeNull();
  });
});
