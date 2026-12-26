import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RecordListComponent, RecordListConfig } from './record-list.component';
import { FORM_REMOVE } from '../form-dialog/form-dialog.component';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';

interface Row {
  id: number;
  name: string;
  size: string;
}

@Component({
  imports: [RecordListComponent],
  template: `<app-record-list [config]="config()" layout="grid">
    <p data-testid="notice">Notice</p>
    <ng-template #card let-row
      ><b data-testid="card">{{ row.name }} ({{ row.size }})</b></ng-template
    >
  </app-record-list>`,
})
class Host {
  readonly config = signal<RecordListConfig<Row>>(null!);
}

function config(over: Partial<RecordListConfig<Row>> = {}) {
  return {
    help: 'rooms.help',
    empty: 'rooms.empty',
    addTitle: 'rooms.add',
    editTitle: 'rooms.edit',
    deleteConfirm: 'rooms.delete',
    name: (r) => r.name,
    fields: [{ key: 'name', label: 'rooms.name', type: 'text', required: true }],
    defaults: { size: 'M' },
    load: vi.fn().mockResolvedValue([{ id: 1, name: 'Hall', size: 'L' }]),
    create: vi.fn().mockResolvedValue({}),
    update: vi.fn().mockResolvedValue({}),
    remove: vi.fn().mockResolvedValue({}),
    changed: vi.fn(),
    ...over,
  } as RecordListConfig<Row> & { remove: () => Promise<unknown> };
}

async function render(c: RecordListConfig<Row>, dialogs = mockDialogs()) {
  const notify = mockNotify();
  TestBed.configureTestingModule({
    imports: [Host],
    providers: [provideTestApp(), dialogs.provider, notify.provider],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.config.set(c);
  await settle(fixture);
  return {
    fixture,
    el: fixture.nativeElement as HTMLElement,
    notify: notify.mock,
    dialogs: dialogs.mock,
  };
}

describe('RecordListComponent', () => {
  it('draws a card for each row, with a button that says what it opens', async () => {
    const { el } = await render(config());
    expect(textOf(el)).toContain('Hall (L)');
    expect(textOf(el)).toContain('rooms.help');
    expect(el.querySelector('li button')!.getAttribute('aria-label')).toBe('common.edit: Hall');
  });

  it('says when there are none', async () => {
    const { el } = await render(config({ load: vi.fn().mockResolvedValue([]) }));
    expect(textOf(el)).toContain('rooms.empty');
  });

  it('reports a failed load', async () => {
    const { el } = await render(config({ load: vi.fn().mockRejectedValue(new Error('x')) }));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it('adds a row with the defaults and reloads', async () => {
    const c = config();
    const dialogs = formDialogs({ name: 'Studio' });
    const { fixture, el } = await render(c, dialogs);
    clickButton(el, 'rooms.add');
    await settle(fixture);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({
      title: 'rooms.add',
      value: { size: 'M' },
    });
    expect(c.create).toHaveBeenCalledWith({ name: 'Studio' });
    expect(c.changed).toHaveBeenCalled();
    expect(c.load).toHaveBeenCalledTimes(2);
  });

  it('edits a row', async () => {
    const c = config({ changed: undefined });
    const { fixture, el } = await render(c, formDialogs({ name: 'Big hall' }));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.update).toHaveBeenCalledWith(1, { name: 'Big hall' });
  });

  it('can open a form of its own, for new rows and to edit or delete one', async () => {
    const form = vi.fn(async (row: Row | undefined, save: (v: Partial<Row>) => Promise<unknown>) =>
      row?.id === 1 && form.mock.calls.length > 2 ? FORM_REMOVE : save({ name: 'Own' }),
    );
    const c = config({ form });
    const { fixture, el } = await render(c, mockDialogs(true));
    clickButton(el, 'rooms.add');
    await settle(fixture);
    expect(c.create).toHaveBeenCalledWith({ name: 'Own' });
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.update).toHaveBeenCalledWith(1, { name: 'Own' });
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.remove).toHaveBeenCalledWith(1);
  });

  it('leaves the list alone when the form is cancelled', async () => {
    const c = config();
    const { fixture, el } = await render(c, formDialogs(undefined, undefined));
    clickButton(el, 'rooms.add');
    await settle(fixture);
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.load).toHaveBeenCalledTimes(1);
  });

  it('deletes a row from its form, after asking', async () => {
    const c = config();
    const { fixture, el, notify, dialogs } = await render(c, mockDialogs(FORM_REMOVE, true));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ removeLabel: 'common.delete' });
    expect(c.remove).toHaveBeenCalledWith(1);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
  });

  it('keeps the row when the manager says no, and reports failed deletes', async () => {
    const c = config({ remove: vi.fn().mockRejectedValue(new Error('in use')) });
    const { fixture, el, notify } = await render(
      c,
      mockDialogs(FORM_REMOVE, false, FORM_REMOVE, true),
    );
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.remove).not.toHaveBeenCalled();
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('says nothing was deleted when the manager stops at the second question', async () => {
    const c = config({ remove: vi.fn().mockResolvedValue(false) });
    const { fixture, el, notify } = await render(c, mockDialogs(FORM_REMOVE, true));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(c.remove).toHaveBeenCalled();
    expect(notify.success).not.toHaveBeenCalled();
    expect(c.load).toHaveBeenCalledTimes(1);
  });

  it('draws the cards sorted, with some folded away', async () => {
    const c = config({
      load: vi.fn().mockResolvedValue([
        { id: 1, name: 'Hall', size: 'L' },
        { id: 2, name: 'Attic', size: 'S' },
        { id: 3, name: 'Old', size: 'M' },
      ]),
      sort: (rows) => [...rows].sort((a, b) => a.name.localeCompare(b.name)),
      folded: (r) => r.name === 'Old',
      foldedLabel: 'rooms.old',
    });
    const { el } = await render(c);
    const cards = [...el.querySelectorAll('[data-testid="card"]')].map((b) => b.textContent);
    expect(cards).toEqual(['Attic (S)', 'Hall (L)', 'Old (M)']);
    expect(el.querySelector('[data-testid="folded"]')!.textContent).toContain('rooms.old');
    expect(el.querySelector('[data-testid="folded"]')!.textContent).toContain('Old (M)');
    expect(el.querySelector('ul')!.classList).toContain('sm:grid-cols-2');
    expect(textOf(el)).toContain('Notice');
  });
});
