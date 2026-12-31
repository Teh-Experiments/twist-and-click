import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { REMOVED } from '../dialog-action.utils';
import { DialogService } from '../dialog.service';
import { student } from '../../../testing/fixtures';
import { FormDialogComponent, FormDialogData, openForm } from './form-dialog.component';
import {
  clickButton,
  fill,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';

interface Room {
  name: string;
  capacity: number | null;
  active: boolean;
  kind: string;
}

async function render(data: FormDialogData<Room>) {
  const dialog = provideDialog(data);
  TestBed.configureTestingModule({
    imports: [FormDialogComponent],
    providers: [provideTestApp(), dialog.providers],
  });
  const fixture = TestBed.createComponent(FormDialogComponent<Room>);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement, ref: dialog.ref };
}

it('takes "no" for an answer in a required list of choices', async () => {
  const save = vi.fn().mockResolvedValue(true);
  const { fixture, el } = await render({
    title: 'x',
    fields: [
      {
        key: 'active',
        label: 'active',
        type: 'select',
        required: true,
        options: [
          { value: true, label: 'yes' },
          { value: false, label: 'no' },
        ],
      },
    ],
    value: { active: false },
    save,
  });
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(textOf(el)).not.toContain('validation.required');
  expect(save).toHaveBeenCalledWith({ active: false });
});

it('sends only what was changed in a record, when asked to', async () => {
  const save = vi.fn().mockResolvedValue(true);
  const { fixture, el } = await render({
    title: 'x',
    fields: [
      { key: 'name', label: 'name', type: 'text' },
      { key: 'capacity', label: 'capacity', type: 'number' },
      { key: 'kind', label: 'kind', type: 'text' },
    ],
    value: { name: 'Big', capacity: 20 },
    onlyChanged: true,
    save,
  });
  fill(el, 'input[type="text"]', 'Large');
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).toHaveBeenCalledWith({ name: 'Large' });
});

it('says what to know first, when there is something', async () => {
  const about = async (intro?: string) => {
    TestBed.resetTestingModule();
    const { el } = await render({ title: 'x', intro, fields: [], save: vi.fn() });
    return el.querySelector('[hlmDialogDescription]')?.textContent;
  };
  expect(await about('Tell Ana.')).toBe('Tell Ana.');
  expect(await about()).toBeUndefined();
});

it('takes a price with a comma, or none', async () => {
  const save = vi.fn().mockResolvedValue(true);
  const { el, fixture } = await render({
    title: 'x',
    fields: [
      { key: 'price', label: 'price', type: 'price' },
      { key: 'other', label: 'other', type: 'price' },
    ],
    save,
  });
  fill(el, 'input', '12,5');
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).toHaveBeenCalledWith({ price: 12.5, other: null });
});

it('keeps the lines of a long text, up to its most letters', async () => {
  const save = vi.fn().mockResolvedValue(true);
  const { fixture, el } = await render({
    title: 'x',
    fields: [{ key: 'name', label: 'note', type: 'textarea', maxLength: 10 }],
    value: { name: 'one\ntwo' },
    save,
  });
  const box = el.querySelector('textarea')!;
  expect(box.value).toBe('one\ntwo');
  expect(box.rows).toBe(3);
  // With a limit of the browser's own, what is pasted would be cut without a word.
  expect(box.hasAttribute('maxlength')).toBe(false);
  fill(el, 'textarea', 'one\ntwo\nthree');
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).not.toHaveBeenCalled();
  expect(box.value).toBe('one\ntwo\nthree');
  expect(textOf(el)).toContain('validation.tooLong');
  expect(textOf(el)).toContain('validation.lettersOver.other');
  fill(el, 'textarea', 'one\ntwo\n3');
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).toHaveBeenCalledWith({ name: 'one\ntwo\n3' });
});

it('refuses a last day before the first', async () => {
  const save = vi.fn().mockResolvedValue(true);
  const { fixture, el } = await render({
    title: 'x',
    fields: [
      { key: 'from', label: 'from', type: 'date', required: true },
      { key: 'until', label: 'until', type: 'date', required: true, notBefore: 'from' },
    ],
    value: { from: '2026-12-10', until: '2026-12-01' } as never,
    save,
  });
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).not.toHaveBeenCalled();
  expect(textOf(el)).toContain('validation.order');
  fill(el, 'input[id$=until]', '2026-12-10');
  clickButton(el, 'common.save');
  await settle(fixture);
  expect(save).toHaveBeenCalledTimes(1);
});

const fields: FormDialogData<Room>['fields'] = [
  { key: 'name', label: 'setup.name', type: 'text', required: true, hint: 'setup.nameHint' },
  { key: 'capacity', label: 'setup.room.capacity', type: 'number' },
  { key: 'active', label: 'setup.active', type: 'checkbox', hint: 'setup.activeHint' },
  {
    key: 'kind',
    label: 'setup.kind',
    type: 'select',
    hint: 'setup.kindHint',
    options: [
      { value: 'big', label: 'Big' },
      { value: 'small', label: 'Small' },
    ],
  },
];

describe('FormDialogComponent', () => {
  it('shows a control per field with the current values', async () => {
    const { el } = await render({
      title: 'setup.room.edit',
      fields,
      value: { name: 'Hall' },
      save: vi.fn(),
    });
    expect(el.textContent).toContain('setup.activeHint');
    expect(textOf(el)).toContain('setup.room.edit');
    expect(textOf(el)).toContain('setup.nameHint');
    expect(textOf(el)).toContain('setup.kindHint');
    expect(el.querySelector<HTMLInputElement>('input[type="text"]')!.value).toBe('Hall');
    expect(optionsOf(el, 'app-select')).toEqual(['Big', 'Small']);
  });

  it('finds a student by typing, and needs one', async () => {
    const save = vi.fn().mockResolvedValue(null);
    const students = [student(), student({ id: 2, name: 'Bea', email: 'bea@example.com' })];
    const { el, fixture } = await render({
      title: 't',
      fields: [{ key: 'name', label: 'who', type: 'student', required: true, students }],
      save,
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.required');
    fill(el, 'input', 'bea@');
    await settle(fixture);
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ name: students[1] });
  });

  it('hides what is typed in a password field', async () => {
    const save = vi.fn().mockResolvedValue(null);
    const { el, fixture } = await render({
      title: 't',
      fields: [{ key: 'name', label: 'managers.yourPassword', type: 'password', required: true }],
      save,
    });
    expect(el.querySelector('input')!.autocomplete).toBe('current-password');
    fill(el, 'input[type="password"]', 'My-pass-1');
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ name: 'My-pass-1' });
  });

  it('cannot be closed while it is saving', async () => {
    let answer!: () => void;
    const save = vi.fn(() => new Promise<void>((done) => (answer = done)));
    const { el, fixture, ref } = await render({
      title: 't',
      fields,
      value: { name: 'Hall' },
      remove: vi.fn(),
      save,
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    const closes = [...el.querySelectorAll<HTMLButtonElement>('[hlmDialogFooter] button')];
    expect(closes.map((b) => b.disabled)).toEqual([true, true, true]);
    expect(ref.initialOptions.disableClose).toBe(true);
    answer();
    await settle(fixture);
    expect(ref.initialOptions.disableClose).toBe(false);
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('does not save until required fields are filled in', async () => {
    const save = vi.fn();
    const { el } = await render({ title: 't', fields, save });
    clickButton(el, 'common.save');
    expect(save).not.toHaveBeenCalled();
  });

  it('saves and closes with what save returned', async () => {
    const save = vi.fn().mockResolvedValue({ id: 4 });
    const { fixture, el, ref } = await render({
      title: 't',
      fields,
      value: { name: 'Hall' },
      save,
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ name: 'Hall', capacity: null, active: false, kind: null });
    expect(ref.close).toHaveBeenCalledWith({ id: 4 });
  });

  it('closes with true when save returns nothing', async () => {
    const { fixture, el, ref } = await render({
      title: 't',
      fields,
      value: { name: 'Hall' },
      save: vi.fn().mockResolvedValue(undefined),
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('stays open when the person stops at a question on the way', async () => {
    const { fixture, el, ref } = await render({
      title: 't',
      fields: [],
      save: vi.fn().mockResolvedValue(false),
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('stays open and shows the error when saving fails', async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { message: 'Invalid', errors: { name: ['Name taken'] } },
    });
    const { fixture, el, ref } = await render({
      title: 't',
      fields,
      value: { name: 'Hall' },
      save: vi.fn().mockRejectedValue(error),
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Name taken');
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('closes without a result on cancel', async () => {
    const { el, ref } = await render({ title: 't', fields: [], save: vi.fn() });
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });
});

describe('FormDialogComponent with a date or time field', () => {
  it.each(['date', 'time'] as const)('lets a %s be emptied part by part', async (type) => {
    const { fixture, el } = await render({
      title: 't',
      fields: [{ key: 'name', label: 'setup.name', type }],
      save: vi.fn(),
    });
    const input = el.querySelector<HTMLInputElement>(`input[type="${type}"]`)!;
    let badInput = true;
    Object.defineProperty(input, 'validity', { get: () => ({ badInput }) });

    // Half empty: an error once left.
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('blur'));
    await settle(fixture);
    expect(textOf(el)).toContain('validation.invalid');

    // Empty: browsers send no input event for this, only the validity changes.
    badInput = false;
    input.dispatchEvent(Object.assign(new Event('animationstart'), { animationName: 'ng-valid' }));
    await settle(fixture);
    expect(textOf(el)).not.toContain('validation.invalid');
  });
});

describe('FormDialogComponent clearing dates', () => {
  it('offers to clear an optional date, and not a required one', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const { fixture, el } = await render({
      title: 't',
      fields: [
        { key: 'name', label: 'a', type: 'date', required: true },
        { key: 'kind', label: 'b', type: 'date' },
      ],
      value: { name: '2026-12-01', kind: '2026-12-21' },
      save,
    });
    const clear = el.querySelectorAll<HTMLButtonElement>('app-clear-date button');
    expect(clear).toHaveLength(1);
    clear[0]!.click();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ name: '2026-12-01', kind: '' });
  });
});

describe('FormDialogComponent with a colour field', () => {
  const colourFields: FormDialogData<Room>['fields'] = [
    { key: 'colour', label: 'setup.discipline.colour', type: 'colour', auto: '#123456', hint: 'h' },
  ];

  it('starts on automatic and saves the colour picked', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const { fixture, el } = await render({ title: 't', fields: colourFields, save });
    expect(textOf(el)).toContain('setup.discipline.colour');
    expect(textOf(el)).toContain('h');
    const auto = el.querySelector<HTMLElement>('[data-testid="colour-auto"]')!;
    expect(auto.getAttribute('aria-checked')).toBe('true');
    expect(auto.querySelector('span')!.style.background).toBeTruthy();
    el.querySelector<HTMLButtonElement>('[data-testid="colour-swatch"]')!.click();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ colour: '#da6a76' });
  });

  it('saves null when left on automatic', async () => {
    const save = vi.fn().mockResolvedValue(true);
    const { fixture, el } = await render({ title: 't', fields: colourFields, save });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(save).toHaveBeenCalledWith({ colour: null });
  });
});

describe('openForm', () => {
  it('offers a delete button only when asked, which closes with REMOVED', async () => {
    const plain = await render({ title: 't', fields, save: vi.fn() });
    expect(plain.el.querySelector('[data-testid="form-remove"]')).toBeNull();
    TestBed.resetTestingModule();
    const remove = vi.fn().mockResolvedValue(true);
    const { fixture, el, ref } = await render({ title: 't', fields, save: vi.fn(), remove });
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(remove).toHaveBeenCalledOnce();
    expect(ref.close).toHaveBeenCalledWith(REMOVED);
  });

  it('goes back to what was typed when nothing was deleted, and says why it failed', async () => {
    const remove = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 500, error: { message: 'In use' } }));
    const { fixture, el, ref } = await render({
      title: 't',
      fields,
      save: vi.fn(),
      remove,
      removeLabel: 'recaps.deleteNotes',
    });
    fill(el, 'input', 'Half typed');
    clickButton(el, 'recaps.deleteNotes');
    await settle(fixture);
    expect(textOf(el)).not.toContain('In use');
    clickButton(el, 'recaps.deleteNotes');
    await settle(fixture);
    expect(textOf(el)).toContain('In use');
    expect(ref.close).not.toHaveBeenCalled();
    expect(el.querySelector<HTMLInputElement>('input')!.value).toBe('Half typed');
  });

  it('labels the submit button as asked, Save otherwise', async () => {
    const { el } = await render({ title: 't', fields, save: vi.fn(), submitLabel: 'common.send' });
    expect(el.querySelector('button[type="submit"]')!.textContent!.trim()).toBe('common.send');
  });

  it('can say what keeping things as they are means, beside a dangerous action', async () => {
    const { el } = await render({
      title: 't',
      fields,
      save: vi.fn(),
      cancelLabel: 'calendar.cancelNo',
      danger: true,
    });
    expect(textOf(el)).toContain('calendar.cancelNo');
    expect(textOf(el)).not.toContain('common.cancel');
  });

  it('opens the form dialog', async () => {
    const open = vi.fn().mockResolvedValue(true);
    const data = { title: 't', fields: [], save: vi.fn() };
    expect(await openForm({ open } as unknown as DialogService, data)).toBe(true);
    expect(open).toHaveBeenCalledWith(FormDialogComponent, data);
  });

  it('gives a long text the lines asked for', async () => {
    const fields = [{ key: 'name', label: 'note', type: 'textarea' as const, rows: 8 }];
    const data = { title: 't', fields, save: vi.fn() };
    const { el } = await render(data);
    expect(el.querySelector('textarea')!.rows).toBe(8);
  });
});
