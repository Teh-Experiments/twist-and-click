import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp, settle, textOf } from '../../../testing/providers';
import { loader } from '../loader.utils';
import { RecordListComponent } from './record-list.component';

interface Row {
  id: number;
  name: string;
  size: string;
}

const hall: Row = { id: 1, name: 'Hall', size: 'L' };
const load = vi.fn<() => Promise<Row[]>>();

@Component({
  imports: [RecordListComponent],
  template: `<app-record-list
    layout="grid"
    help="rooms.help"
    addLabel="rooms.add"
    empty="rooms.empty"
    foldedLabel="rooms.old"
    [records]="records"
    [rows]="records.value() ?? []"
    [folded]="folded()"
    (add)="did('add')"
    (open)="did($event)"
  >
    <p data-testid="notice">Notice</p>
    <ng-template #card let-row
      ><b data-testid="card">{{ row.name }} ({{ row.size }})</b></ng-template
    >
  </app-record-list>`,
})
class HostComponent {
  readonly records = loader(() => load());
  readonly folded = signal<Row[]>([]);
  readonly did = vi.fn();
}

describe('RecordListComponent', () => {
  async function render(folded: Row[] = []) {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.folded.set(folded);
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, page: fixture.componentInstance };
  }

  beforeEach(() => load.mockReset().mockResolvedValue([hall]));

  it('draws a card for each row, side by side, with what goes above them', async () => {
    const { el } = await render();
    expect(textOf(el)).toContain('Hall (L)');
    expect(textOf(el)).toContain('rooms.help');
    expect(textOf(el)).toContain('Notice');
    expect(el.querySelector('ul')!.classList).toContain('sm:grid-cols-2');
    expect(el.querySelector('[data-testid=folded]')).toBeNull();
  });

  it('says which record a card opens, and that one is to be added', async () => {
    const { el, page } = await render();
    clickButton(el, 'rooms.add');
    expect(page.did).toHaveBeenLastCalledWith('add');
    const card = el.querySelector<HTMLButtonElement>('li button')!;
    expect(card.getAttribute('aria-label')).toBe('common.edit: Hall');
    card.click();
    expect(page.did).toHaveBeenLastCalledWith(hall);
  });

  it('folds some away, also when there are no others', async () => {
    load.mockResolvedValue([]);
    const { el } = await render([{ id: 3, name: 'Old', size: 'M' }]);
    const folded = el.querySelector('[data-testid=folded]')!;
    expect(folded.textContent).toContain('rooms.old');
    expect(folded.textContent).toContain('Old (M)');
    expect(textOf(el)).not.toContain('rooms.empty');
  });

  it('says when there are none', async () => {
    load.mockResolvedValue([]);
    expect(textOf((await render()).el)).toContain('rooms.empty');
  });

  it('offers to load again what could not be loaded', async () => {
    load.mockRejectedValueOnce(new Error('x'));
    const { el, fixture } = await render();
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('Hall (L)');
  });
});
