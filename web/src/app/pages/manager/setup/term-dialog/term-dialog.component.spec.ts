import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Term } from '../../../../core/school.model';
import { SetupApiService } from '../../../../core/setup-api.service';
import { DialogService } from '../../../../shared/dialog.service';
import { FORM_REMOVE } from '../../../../shared/form-dialog/form-dialog.component';
import { classLimit, classSummary, term } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  fill,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { TermDialogComponent, openTerm } from './term-dialog.component';

describe('TermDialogComponent', () => {
  const rows = [
    classLimit({ max_students: 12 }),
    classLimit({ class: classSummary({ id: 9 }), capacity: null }),
  ];
  const first = `#td-limit-${classSummary().id}`;

  async function render(edited?: Term, classLimits = vi.fn().mockResolvedValue({ data: rows })) {
    const api = mockService(SetupApiService, { classLimits });
    const save = vi.fn().mockResolvedValue(term());
    const dialog = provideDialog({ term: edited, value: { period: 'monthly' }, save });
    TestBed.configureTestingModule({
      imports: [TermDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(TermDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const send = async () => {
      submit(el);
      await settle(fixture);
    };
    return { fixture, el, api: api.mock, save, send, ref: dialog.ref };
  }

  const list = (el: HTMLElement) =>
    el.querySelector<HTMLDetailsElement>('[data-testid=class-limits]')!;

  function write(el: HTMLElement) {
    fill(el, '#td-name', 'Winter');
    fill(el, '#td-from', '2027-01-11');
    fill(el, '#td-to', '2027-03-31');
  }

  it('makes a term with how many students each class takes, starting with those of the latest', async () => {
    const { el, api, save, send, ref } = await render();
    expect(api.classLimits).toHaveBeenCalledWith(undefined);
    expect(textOf(el)).toContain('setup.term.add');
    expect(el.querySelector('[data-testid=form-remove]')).toBeNull();
    expect(list(el).open).toBe(false);
    expect(textOf(list(el))).toContain('setup.term.ownLimits.one');
    expect(textOf(list(el))).toContain('setup.term.limitsNew');
    expect(el.querySelector<HTMLInputElement>(first)!.value).toBe('12');
    expect(el.querySelector<HTMLInputElement>(first)!.placeholder).toBe('30');
    expect(el.querySelector<HTMLInputElement>('#td-limit-9')!.placeholder).toBe(
      'setup.term.noLimit',
    );
    write(el);
    choose(el, '#td-period', 'setup.term.periods.bimonthly');
    fill(el, '#td-limit-9', '8');
    await send();
    expect(save).toHaveBeenCalledWith({
      name: 'Winter',
      starts_on: '2027-01-11',
      ends_on: '2027-03-31',
      period: 'bimonthly',
      limits: [
        { dance_class_id: classSummary().id, max_students: 12 },
        { dance_class_id: 9, max_students: 8 },
      ],
    });
    expect(ref.close).toHaveBeenCalledWith(term());
  });

  it('sends only what changed in a term there is', async () => {
    const { el, api, save, send, fixture } = await render(term());
    expect(api.classLimits).toHaveBeenCalledWith(7);
    expect(textOf(list(el))).not.toContain('setup.term.limitsNew');
    fill(el, first, '');
    await settle(fixture);
    expect(el.querySelector('[data-testid=own-limits]')).toBeNull();
    await send();
    expect(save).toHaveBeenLastCalledWith({
      limits: [{ dance_class_id: classSummary().id, max_students: null }],
    });
    fill(el, first, '12');
    fill(el, '#td-name', 'Fall');
    await send();
    expect(save).toHaveBeenLastCalledWith({ name: 'Fall' });
  });

  it('unfolds the classes to show a number that makes no sense', async () => {
    const { el, save, send } = await render(term());
    for (const [wrong, text] of [
      ['0', 'validation.min'],
      ['1001', 'validation.max'],
      ['2.5', 'validation.invalid'],
    ]) {
      fill(el, first, wrong);
      await send();
      expect(list(el).open).toBe(true);
      expect(textOf(list(el))).toContain(text);
    }
    expect(save).not.toHaveBeenCalled();
  });

  it('asks for the name and the dates, with the classes still folded', async () => {
    const { el, save, send } = await render();
    await send();
    expect(textOf(el)).toContain('validation.required');
    expect(list(el).open).toBe(false);
    expect(save).not.toHaveBeenCalled();
  });

  it('remembers that the manager unfolded the classes', async () => {
    const { el, fixture } = await render();
    list(el).open = true;
    list(el).dispatchEvent(new Event('toggle'));
    await settle(fixture);
    expect(list(el).open).toBe(true);
  });

  it('works without the classes: loading them failed, or there are none', async () => {
    const limits = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue({ data: [] });
    const { el, save, send, fixture } = await render(undefined, limits);
    expect(el.querySelector('app-load-failed')).not.toBeNull();
    write(el);
    await send();
    // The server copies those of the term before.
    expect(save.mock.calls[0][0]).not.toHaveProperty('limits');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector('app-load-failed')).toBeNull();
    expect(list(el)).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#td-name')!.value).toBe('Winter');
  });

  it('stays open when the manager stops at a question or the server says no', async () => {
    const { el, save, send, ref } = await render(term());
    save.mockResolvedValueOnce(false);
    await send();
    expect(ref.close).not.toHaveBeenCalled();
    const errors = { starts_on: ['It overlaps with Spring.'] };
    save.mockRejectedValueOnce(new HttpErrorResponse({ status: 422, error: { errors } }));
    await send();
    expect(textOf(el)).toContain('It overlaps with Spring.');
    save.mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    fill(el, '#td-from', '2026-09-02');
    await send();
    expect(el.querySelector('form [role=alert]')).not.toBeNull();
    save.mockResolvedValueOnce(undefined);
    await send();
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('closes to delete the term, or without saving', async () => {
    const { el, ref } = await render(term());
    el.querySelector<HTMLButtonElement>('[data-testid=form-remove]')!.click();
    expect(ref.close).toHaveBeenLastCalledWith(FORM_REMOVE);
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenLastCalledWith();
  });

  it('opens as a dialog', async () => {
    const open = vi.fn().mockResolvedValue('saved');
    const data = { save: vi.fn() };
    expect(await openTerm({ open } as unknown as DialogService, data)).toBe('saved');
    expect(open).toHaveBeenCalledWith(TermDialogComponent, data);
  });
});
