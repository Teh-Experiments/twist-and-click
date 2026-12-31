import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Term } from '../../../../core/school.model';
import { SetupApiService } from '../../../../core/setup-api.service';
import { DialogService } from '../../../../shared/dialog.service';
import { REMOVED } from '../../../../shared/dialog-action.utils';
import { classLimit, classSummary, term } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  fill,
  mockDialogs,
  mockNotify,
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

  async function render(
    edited?: Term,
    classLimits = vi.fn().mockResolvedValue({ data: rows }),
    dialogs = mockDialogs(),
    remove?: () => Promise<boolean>,
  ) {
    const api = mockService(SetupApiService, {
      classLimits,
      createTerm: term(),
      updateTerm: term(),
    });
    const notify = mockNotify();
    const dialog = provideDialog({ term: edited, value: { period: 'monthly' }, remove });
    TestBed.configureTestingModule({
      imports: [TermDialogComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        dialogs.provider,
        dialog.providers,
      ],
    });
    const fixture = TestBed.createComponent(TermDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const send = async () => {
      submit(el);
      await settle(fixture);
    };
    return { fixture, el, api: api.mock, notify: notify.mock, send, ref: dialog.ref };
  }

  const list = (el: HTMLElement) =>
    el.querySelector<HTMLDetailsElement>('[data-testid=class-limits]')!;

  function write(el: HTMLElement) {
    fill(el, '#td-name', 'Winter');
    fill(el, '#td-from', '2027-01-11');
    fill(el, '#td-to', '2027-03-31');
  }

  it('makes a term with how many students each class takes, starting with those of the latest', async () => {
    const { el, api, send, ref } = await render();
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
    expect(api.createTerm).toHaveBeenCalledWith({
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
    const { el, api, send, fixture } = await render(term());
    expect(api.classLimits).toHaveBeenCalledWith(7);
    expect(textOf(list(el))).not.toContain('setup.term.limitsNew');
    fill(el, first, '');
    await settle(fixture);
    expect(el.querySelector('[data-testid=own-limits]')).toBeNull();
    await send();
    expect(api.updateTerm).toHaveBeenLastCalledWith(7, {
      limits: [{ dance_class_id: classSummary().id, max_students: null }],
    });
    fill(el, first, '12');
    fill(el, '#td-name', 'Fall');
    await send();
    expect(api.updateTerm).toHaveBeenLastCalledWith(7, { name: 'Fall' });
  });

  it('unfolds the classes to show a number that makes no sense', async () => {
    const { el, api, send } = await render(term());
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
    expect(api.updateTerm).not.toHaveBeenCalled();
  });

  it('asks for the name and the dates, with the classes still folded', async () => {
    const { el, api, send } = await render();
    await send();
    expect(textOf(el)).toContain('validation.required');
    expect(list(el).open).toBe(false);
    expect(api.createTerm).not.toHaveBeenCalled();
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
    const { el, api, send, fixture } = await render(undefined, limits);
    expect(el.querySelector('app-load-failed')).not.toBeNull();
    write(el);
    await send();
    // The server copies those of the term before.
    expect(api.createTerm.mock.calls[0][0]).not.toHaveProperty('limits');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector('app-load-failed')).toBeNull();
    expect(list(el)).toBeNull();
    expect(el.querySelector<HTMLInputElement>('#td-name')!.value).toBe('Winter');
  });

  it('asks before new dates take something from students, and stays open when told no', async () => {
    const conflict = new HttpErrorResponse({
      status: 409,
      error: { message: 'Takes 3 students out', confirm_required: true },
    });
    const { el, api, notify, send, ref } = await render(
      term(),
      undefined,
      mockDialogs(false, true),
    );
    api.updateTerm.mockRejectedValueOnce(conflict).mockRejectedValueOnce(conflict);
    fill(el, '#td-from', '2026-09-02');
    await send();
    expect(api.updateTerm).toHaveBeenCalledTimes(1);
    expect(ref.close).not.toHaveBeenCalled();
    await send();
    expect(api.updateTerm).toHaveBeenLastCalledWith(7, { starts_on: '2026-09-02', confirm: true });
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(ref.close).toHaveBeenCalledWith(term());
  });

  it('says why the server refuses it', async () => {
    const { el, api, send, ref } = await render(term());
    const errors = { starts_on: ['It overlaps with Spring.'] };
    api.updateTerm
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 422, error: { errors } }))
      .mockRejectedValueOnce(new HttpErrorResponse({ status: 500 }));
    await send();
    expect(textOf(el)).toContain('It overlaps with Spring.');
    fill(el, '#td-from', '2026-09-02');
    await send();
    expect(el.querySelector('form [role=alert]')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('closes to delete the term, or without saving', async () => {
    const remove = vi.fn().mockResolvedValue(true);
    const { fixture, el, ref } = await render(term(), undefined, undefined, remove);
    el.querySelector<HTMLButtonElement>('[data-testid=form-remove]')!.click();
    await settle(fixture);
    expect(ref.close).toHaveBeenLastCalledWith(REMOVED);
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenLastCalledWith();
  });

  it('opens as a dialog', async () => {
    const open = vi.fn().mockResolvedValue('saved');
    const data = { term: term() };
    expect(await openTerm({ open } as unknown as DialogService, data)).toBe('saved');
    expect(open).toHaveBeenCalledWith(TermDialogComponent, data);
  });
});
