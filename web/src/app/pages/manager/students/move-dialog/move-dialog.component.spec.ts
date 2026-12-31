import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { Enrolment } from '../../../../core/school.model';
import {
  classSummary,
  classWithCounts,
  enrolment,
  student,
  term,
} from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  findButton,
  mockService,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { MoveDialogComponent } from './move-dialog.component';

describe('MoveDialogComponent', () => {
  const autumn = { id: 7, name: 'Autumn', starts_on: '2026-09-01', ends_on: '2026-12-31' };
  const winter = { id: 8, name: 'Winter', starts_on: '2027-01-01', ends_on: '2027-03-31' };
  const mine = enrolment({ id: 40, term_id: 7, term: autumn, class: classSummary() });
  const tango = classSummary({
    id: 12,
    weekday: 3,
    discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
  });

  const emails = { sent: 1, mail_configured: true };

  const tick = (el: HTMLElement, id: string) => el.querySelector<HTMLElement>(id)!.click();

  async function render(
    from: Enrolment = mine,
    enrolments: Enrolment[] = [from],
    failures: Error[] = [],
  ) {
    const api = mockService(EnrolmentsApiService, {
      termOverview: {
        term: term(),
        classes: [
          classWithCounts(),
          classWithCounts({ id: 11, weekday: 4, starts_at: '20:30' }),
          classWithCounts({ ...tango }),
          classWithCounts({ id: 13, weekday: 5, active: false }),
          classWithCounts({ id: 14, weekday: 6 }),
        ],
      },
      move: vi.fn().mockResolvedValue({ emails }),
    });
    for (const failure of failures) api.mock.termOverview.mockRejectedValueOnce(failure);
    const dialog = provideDialog({ enrolment: from, student: student({ enrolments }) });
    TestBed.configureTestingModule({
      imports: [MoveDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(MoveDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock, ref: dialog.ref };
  }

  const move = (el: HTMLElement) => findButton(el, 'enrolments.move') as HTMLButtonElement;

  it('offers the other active classes of the term, except the ones they are in', async () => {
    const { fixture, el, api } = await render(mine, [
      mine,
      // In it until a day still to come.
      enrolment({ id: 41, term_id: 7, dance_class_id: 14, term: autumn, ends_on: '2099-12-01' }),
    ]);
    expect(api.termOverview).toHaveBeenCalledWith(7);
    expect(optionsOf(el, '#mv-class')).toEqual([
      expect.stringContaining('20:30'),
      expect.stringContaining('Tango'),
    ]);
    expect(el.querySelector('#mv-later')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.move).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.required');
  });

  it('moves them with the same role, in the later terms too unless unticked', async () => {
    const { fixture, el, api, ref } = await render(mine, [
      mine,
      enrolment({ id: 42, term_id: 8, term: winter }),
    ]);
    choose(el, '#mv-class', '20:30');
    await settle(fixture);
    expect(textOf(el.querySelector('#mv-role')!)).toContain('roles.leader');
    expect(textOf(el)).toContain('enrolments.moveLater');
    move(el).click();
    await settle(fixture);
    expect(api.move).toHaveBeenCalledWith(40, {
      dance_class_id: 11,
      role: 'leader',
      later_terms: true,
      notify: true,
    });
    expect(ref.close).toHaveBeenCalledWith({ emails });
    el.querySelector<HTMLElement>('#mv-later')!.click();
    choose(el, '#mv-role', 'roles.both');
    await settle(fixture);
    move(el).click();
    await settle(fixture);
    expect(api.move).toHaveBeenLastCalledWith(40, {
      dance_class_id: 11,
      role: 'both',
      later_terms: false,
      notify: true,
    });
  });

  it('asks for a role when the old class had none, and sends none to a class without them', async () => {
    const solo = enrolment({ id: 43, role: null, dance_class_id: 99, term_id: 7, term: autumn });
    const { fixture, el, api } = await render(solo);
    choose(el, '#mv-class', '20:30');
    await settle(fixture);
    expect(textOf(el.querySelector('#mv-role')!)).toContain('enrolments.pickRole');
    submit(el);
    await settle(fixture);
    expect(api.move).not.toHaveBeenCalled();
    choose(el, '#mv-class', 'Tango');
    await settle(fixture);
    expect(el.querySelector('#mv-role')).toBeNull();
    move(el).click();
    await settle(fixture);
    expect(api.move).toHaveBeenCalledWith(43, {
      dance_class_id: 12,
      role: null,
      later_terms: false,
      notify: true,
    });
  });

  it('says that their partner stays, and shows why a move was refused', async () => {
    const paired = { ...mine, partner: { couple_id: 5, user_id: 21, name: 'Iván' } };
    const { fixture, el, api, ref } = await render(paired);
    expect(el.querySelector('[data-testid=partner-stays]')).not.toBeNull();
    api.move.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Already in that class.' } }),
    );
    choose(el, '#mv-class', '20:30');
    await settle(fixture);
    move(el).click();
    await settle(fixture);
    expect(el.querySelector('[role=alert]')!.textContent).toContain('Already in that class');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });

  it('loads the classes again when that failed', async () => {
    const { fixture, el } = await render(mine, [mine], [new Error('x')]);
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    choose(el, '#mv-class', '20:30');
    await settle(fixture);
    expect(move(el).disabled).toBe(false);
  });

  it('tells the student unless unticked', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#mv-class', '20:30');
    el.querySelector<HTMLElement>('#mv-notify')!.click();
    await settle(fixture);
    move(el).click();
    await settle(fixture);
    expect(api.move).toHaveBeenCalledWith(40, expect.objectContaining({ notify: false }));
  });

  it('keeps what was unticked when the class is chosen or changed afterwards', async () => {
    const next = enrolment({ id: 42, term_id: 8, term: winter });
    const { fixture, el, api } = await render(mine, [mine, next]);
    tick(el, '#mv-notify');
    choose(el, '#mv-class', '20:30');
    await settle(fixture);
    tick(el, '#mv-later');
    choose(el, '#mv-class', 'Tango');
    await settle(fixture);
    clickButton(el, 'enrolments.move');
    await settle(fixture);
    expect(api.move).toHaveBeenCalledWith(
      40,
      expect.objectContaining({ dance_class_id: 12, notify: false, later_terms: false }),
    );
  });
});
