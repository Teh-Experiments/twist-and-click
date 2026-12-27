import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTestApp, settle, textOf } from '../../../testing/providers';
import { StatsTableComponent } from './stats-table.component';
import { StatsAction, StatsColumn, StatsSort } from './stats-table.model';

/** The name at the start of a cell, without the badge or line after it. */
const name = (cell: string) => cell.replace(/setup\.inactive|Joined.*$/, '');

interface Row {
  id: number;
  name: string;
  absences: number;
  role: string | null;
  attendance: number | null;
}

const COLUMNS: StatsColumn<Row>[] = [
  {
    key: 'name',
    label: 'stats.student',
    type: 'name',
    value: (r) => r.name,
    link: (r) =>
      r.id === 3 ? null : { path: ['/manager/students', r.id], query: { tab: 'stats' } },
    note: (r) => (r.id === 2 ? { key: 'setup.inactive', tone: 'muted' } : null),
    detail: (r) => (r.id === 1 ? 'Joined 3 Oct' : null),
  },
  {
    key: 'role',
    label: 'stats.role',
    type: 'text',
    value: (r) => r.role,
    translate: true,
    sortable: false,
  },
  {
    key: 'absences',
    label: 'stats.absences',
    type: 'count',
    value: (r) => r.absences,
    muted: (r) => (r.id === 1 ? '/ 9' : null),
    note: (r) =>
      r.absences > 3 ? { key: 'stats.unbalanced', params: { n: 1 }, tone: 'warning' } : null,
  },
  {
    key: 'link',
    label: 'stats.date',
    type: 'count',
    value: (r) => r.id,
    link: (r) => ({ path: ['/manager/sessions', r.id] }),
  },
  { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (r) => r.attendance },
];

const ROWS: Row[] = [
  { id: 1, name: 'Ana', absences: 2, role: 'roles.leader', attendance: 0.8 },
  { id: 2, name: 'Bea', absences: 4, role: null, attendance: 0.6 },
  { id: 3, name: 'Carla', absences: 2, role: 'roles.follower', attendance: null },
];

@Component({
  imports: [StatsTableComponent],
  template: `
    <app-stats-table
      heading="stats.students"
      help="stats.studentsHelp"
      footnote="stats.bySessionHelp"
      testId="table"
      [columns]="columns()"
      [rows]="rows()"
      [rowKey]="key"
      [ranked]="ranked()"
      [sort]="sort()"
      [limit]="limit()"
      [csv]="csv()"
      [action]="action()"
      (act)="acted = $event"
      (download)="downloads = downloads + 1"
    >
      <span actions>extra action</span>
    </app-stats-table>
  `,
})
class HostComponent {
  readonly columns = signal(COLUMNS);
  readonly rows = signal(ROWS);
  readonly ranked = signal(true);
  readonly sort = signal<StatsSort | null>({ key: 'absences', dir: 'desc' });
  readonly limit = signal<number | null>(null);
  readonly csv = signal(true);
  readonly key = (r: Row) => r.id;
  readonly action = signal<StatsAction<Row> | null>(null);
  acted: Row | null = null;
  downloads = 0;
}

describe('StatsTableComponent', () => {
  async function render(change: (host: HostComponent) => void = () => {}) {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(HostComponent);
    change(fixture.componentInstance);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const table = () => el.querySelector('table')!;
    const rows = () =>
      [...table().querySelectorAll('tbody tr')].map((tr) =>
        [...tr.querySelectorAll('td')].map((td) => td.textContent!.replace(/\s+/g, ' ').trim()),
      );
    const heading = (label: string) =>
      [...table().querySelectorAll('th')].find((th) => th.textContent!.includes(label))!;
    return { fixture, el, host: fixture.componentInstance, rows, heading };
  }

  it('puts a button on every row, on phones too, that says whose it is', async () => {
    const plain = await render();
    const width = (el: HTMLElement) => parseFloat(el.querySelector('table')!.style.minWidth);
    const before = width(plain.el);
    expect(plain.el.querySelectorAll('td button')).toHaveLength(0);
    TestBed.resetTestingModule();

    const { el, host } = await render((h) =>
      h.action.set({
        label: 'badges.manage.give',
        icon: 'iconoirStar',
        about: (r) => r.name,
        disabled: (r) => r.id === 2,
      }),
    );
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('tbody button')];
    // Bea has the most absences, so she goes first.
    expect(buttons.map((b) => b.disabled)).toEqual([true, false, false]);
    expect(textOf(buttons[1])).toMatch(/badges\.manage\.give\s*Ana/);
    buttons[1].click();
    expect(host.acted?.id).toBe(1);
    el.querySelectorAll<HTMLButtonElement>('ul button')[2].click();
    expect(host.acted?.id).toBe(3);
    expect(width(el)).toBeGreaterThan(before);
  });

  it('widens a column of money for its longest amount', async () => {
    const money = COLUMNS.map((c) =>
      c.key === 'absences' ? { ...c, type: 'money' as const, text: () => '12.345.678,00 COP' } : c,
    );
    const { el } = await render((host) => host.columns.set(money));
    expect(el.querySelectorAll('col')[3].style.width).toBe('10rem');
  });

  it('widens a column for a long heading, and the table with it', async () => {
    const long = COLUMNS.map((c) => (c.key === 'absences' ? { ...c, label: 'Abwesenheiten' } : c));
    const sizes = ({ el }: { el: HTMLElement }) => ({
      column: parseFloat(el.querySelectorAll('col')[3].style.width),
      table: parseFloat(el.querySelector('table')!.style.minWidth),
    });
    const wide = sizes(await render((host) => host.columns.set(long)));
    TestBed.resetTestingModule();
    const short = COLUMNS.map((c) => (c.key === 'absences' ? { ...c, label: 'Late' } : c));
    const usual = sizes(await render((host) => host.columns.set(short)));
    expect([usual.column, wide.column]).toEqual([6.5, 9]);
    expect(wide.table - usual.table).toBe(2.5);
  });

  it('draws the heading, the ranking, every figure and the links', async () => {
    const { el, rows } = await render();
    const text = textOf(el);
    expect(text).toContain('stats.students');
    expect(text).toContain('stats.studentsHelp');
    expect(text).toContain('stats.bySessionHelp');
    expect(text).toContain('extra action');
    expect(rows()).toEqual([
      ['1', 'Beasetup.inactive', '—', '4stats.unbalanced', '2', '60 %'],
      ['2', 'AnaJoined 3 Oct', 'roles.leader', '2 / 9', '1', '80 %'],
      ['2', 'Carla', 'roles.follower', '2', '3', '—'],
    ]);
    const firstRow = el.querySelector('tbody tr')!;
    const links = [...firstRow.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/manager/students/2?tab=stats', '/manager/sessions/2']);
    expect(
      el.querySelectorAll('tbody tr')[2].querySelector('a[href^="/manager/students"]'),
    ).toBeNull();
    // One bar for each attendance that has a figure; Bea's is under 75%.
    const meters = el.querySelectorAll('table app-meter');
    expect(meters.length).toBe(2);
  });

  it('sorts by a heading, flips on a second click, and marks the order', async () => {
    const { fixture, rows, heading } = await render();
    expect(heading('stats.absences').getAttribute('aria-sort')).toBe('descending');
    expect(heading('stats.student').getAttribute('aria-sort')).toBe('none');
    expect(heading('stats.role').getAttribute('aria-sort')).toBeNull();
    heading('stats.student').querySelector('button')!.click();
    fixture.detectChanges();
    expect(rows().map((r) => name(r[1]))).toEqual(['Ana', 'Bea', 'Carla']);
    expect(rows().map((r) => r[0])).toEqual(['1', '2', '3']);
    heading('stats.student').querySelector('button')!.click();
    fixture.detectChanges();
    expect(rows().map((r) => name(r[1]))).toEqual(['Carla', 'Bea', 'Ana']);
    expect(heading('stats.student').getAttribute('aria-sort')).toBe('descending');
    heading('stats.attendance').querySelector('button')!.click();
    fixture.detectChanges();
    expect(rows().map((r) => r[5])).toEqual(['80 %', '60 %', '—']);
    heading('stats.attendance').querySelector('button')!.click();
    fixture.detectChanges();
    expect(rows().map((r) => r[5])).toEqual(['60 %', '80 %', '—']);
    expect(heading('stats.attendance').getAttribute('aria-sort')).toBe('ascending');
    // A heading that does not sort has no button.
    expect(heading('stats.role').querySelector('button')).toBeNull();
  });

  it('shows the first rows until "Show all", and back', async () => {
    const { fixture, el, rows } = await render((h) => h.limit.set(2));
    expect(rows().length).toBe(2);
    const toggle = () =>
      [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('stats.show'))!;
    expect(toggle().textContent).toContain('stats.showAll');
    toggle().click();
    fixture.detectChanges();
    expect(rows().length).toBe(3);
    expect(toggle().textContent).toContain('stats.showFewer');
    toggle().click();
    fixture.detectChanges();
    expect(rows().length).toBe(2);
  });

  it('has no ranking, order or limit when not asked for', async () => {
    const { el, rows } = await render((h) => {
      h.ranked.set(false);
      h.sort.set(null);
      h.limit.set(5);
    });
    expect(rows().map((r) => name(r[0]))).toEqual(['Ana', 'Bea', 'Carla']);
    expect(el.querySelector('th')!.textContent).not.toContain('#');
    expect(textOf(el)).not.toContain('stats.showAll');
  });

  it('on phones shows the name, the attendance and the other figures on a second line', async () => {
    const { el } = await render();
    const items = el.querySelectorAll('ul li');
    expect(items.length).toBe(3);
    const first = textOf(items[0] as HTMLElement);
    expect(first).toContain('Bea');
    expect(first).toContain('60 %');
    expect(first).toContain('stats.absences 4');
    expect(first).toContain('stats.unbalanced');
    expect(textOf(items[1] as HTMLElement)).toContain('stats.absences 2 / 9');
  });

  it('uses a marked figure, or the first count, beside the name on phones', async () => {
    const counts = COLUMNS.filter((c) => c.type !== 'percent');
    const { fixture, el } = await render((h) => h.columns.set(counts));
    expect(textOf(el.querySelector('ul li')!)).toMatch(/Bea.*4/);
    fixture.componentInstance.columns.set([
      counts[0],
      { ...counts[2], main: false },
      { ...counts[3], main: true },
    ]);
    fixture.detectChanges();
    const line = el.querySelector('ul li p')!;
    expect(textOf(line as HTMLElement)).toContain('stats.absences');
    expect(textOf(line as HTMLElement)).not.toContain('stats.date');
    fixture.componentInstance.columns.set([counts[0]]);
    fixture.detectChanges();
    expect(el.querySelector('ul li p')).toBeNull();
  });

  it('downloads, or hides the button', async () => {
    const { fixture, el, host } = await render();
    const csv = () =>
      [...el.querySelectorAll('button')].find((b) => b.textContent!.includes('stats.csv'));
    csv()!.click();
    expect(host.downloads).toBe(1);
    host.csv.set(false);
    fixture.detectChanges();
    expect(csv()).toBeUndefined();
  });

  it('says when there is nothing to show', async () => {
    const { el } = await render((h) => h.rows.set([]));
    expect(el.querySelector('table')).toBeNull();
    expect(textOf(el)).toContain('stats.none');
  });
});
