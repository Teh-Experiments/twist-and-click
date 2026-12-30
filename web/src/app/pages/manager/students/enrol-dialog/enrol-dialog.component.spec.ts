import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../../core/setup-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { Term } from '../../../../core/school.model';
import { addDays, toIsoDate } from '../../../../shared/dates.utils';
import {
  classSummary,
  classWithCounts,
  enrolment,
  student,
  term,
  studentList,
} from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  fill,
  findButton,
  mockServices,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
} from '../../../../../testing/providers';
import { EnrolDialogComponent } from './enrol-dialog.component';

describe('EnrolDialogComponent', () => {
  const today = toIsoDate(new Date());
  const running = term({
    id: 7,
    name: 'Now',
    starts_on: addDays(today, -10),
    ends_on: addDays(today, 60),
    current: true,
  });
  const next = term({
    id: 8,
    name: 'Next',
    starts_on: addDays(today, 61),
    ends_on: addDays(today, 120),
  });
  const tango = classWithCounts({
    ...classSummary({
      id: 12,
      weekday: 3,
      discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
    }),
    counts: { leader: 0, follower: 0, both: 0, total: 3 },
  });

  /** She followed in this discipline before. */
  const danced = student({ enrolments: [enrolment({ role: 'follower' })] });

  async function render(terms: Term[] | Error = [running, next]) {
    const api = mockServices([SetupApiService, StudentsApiService, EnrolmentsApiService], {
      terms:
        terms instanceof Error
          ? vi.fn().mockRejectedValueOnce(terms).mockResolvedValue([running, next])
          : terms,
      termOverview: vi.fn(async (id: number) => ({
        term: running,
        classes:
          id === 7
            ? [classWithCounts(), tango, classWithCounts({ id: 13, active: false })]
            : [classWithCounts({ id: 14, starts_at: '21:00' })],
      })),
      list: studentList([
        student(),
        student({ id: 21, name: 'Iván Sanz', email: 'ivan@example.com' }),
      ]),
      enrol: UNUSED,
    });
    const dialog = provideDialog(danced);
    TestBed.configureTestingModule({
      imports: [EnrolDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(EnrolDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock, ref: dialog.ref };
  }

  it('offers the active classes of the current term', async () => {
    const { el, api } = await render();
    expect(api.termOverview).toHaveBeenCalledWith(7);
    const options = optionsOf(el, '#en-class');
    expect(options.length).toBe(2);
    expect(options[0]).toContain('Lindy Hop');
    expect(textOf(el.querySelector('#en-class')!)).toContain('enrolments.pickClass');
  });

  it('enrols a partner too, when one is picked', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#en-class', 'Lindy Hop');
    fixture.detectChanges();
    fill(el, '#en-partner', 'iván');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(expect.objectContaining({ partner: { user_id: 21 } }));
  });

  it('enrols in a partnered class with the chosen role', async () => {
    const { fixture, el, api, ref } = await render();
    choose(el, '#en-class', 'Lindy Hop');
    fixture.detectChanges();
    choose(el, '#en-role', 'roles.leader');
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith({
      user_id: 20,
      dance_class_id: 10,
      term_id: 7,
      role: 'leader',
    });
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('asks how they pay when the term offers more than one price', async () => {
    const priced = term({
      ...running,
      price_unit: 'month',
      prices: [
        { price_unit: 'month', price: 40 },
        { price_unit: 'quarter', price: 110 },
      ],
    });
    const { fixture, el, api } = await render([priced, next]);
    // The options in the usual order (quarter, then month); the term’s default picked.
    expect(optionsOf(el, '#en-plan')).toEqual([
      expect.stringMatching(/^setup\.term\.units\.quarter · .*110/),
      expect.stringMatching(/^setup\.term\.units\.month · .*40/),
    ]);
    expect(textOf(el.querySelector('#en-plan')!)).toContain('setup.term.units.month');
    choose(el, '#en-class', 'Tango');
    fixture.detectChanges();
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(api.enrol).toHaveBeenLastCalledWith(expect.objectContaining({ price_unit: 'month' }));
    choose(el, '#en-plan', 'setup.term.units.quarter');
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(api.enrol).toHaveBeenLastCalledWith(expect.objectContaining({ price_unit: 'quarter' }));
  });

  it('shows the only price, of the class itself when it has one', async () => {
    const priced = term({
      ...running,
      price_unit: 'month',
      prices: [{ price_unit: 'month', price: 40 }],
      class_prices: [{ dance_class_id: 12, price_unit: 'month', price: 55 }],
    });
    const { fixture, el } = await render([priced, next]);
    expect(el.querySelector('#en-plan')).toBeNull();
    expect(textOf(el.querySelector('[data-testid=price]')!)).toContain('setup.term.per.month');
    choose(el, '#en-class', 'Tango');
    fixture.detectChanges();
    expect(textOf(el.querySelector('[data-testid=price]')!)).toContain('setup.term.per.month');
  });

  it('gives each one’s half of the price for a couple once a partner is picked', async () => {
    const said = (el: HTMLElement) => textOf(el.querySelector<HTMLElement>('#en-plan')!);
    const { fixture, el } = await render([
      term({
        ...running,
        price_unit: 'month',
        prices: [
          { price_unit: 'month', price: 40, couple_price: 70 },
          { price_unit: 'quarter', price: 110 },
        ],
      }),
    ]);
    choose(el, '#en-class', 'Lindy Hop');
    fixture.detectChanges();
    expect(said(el)).toMatch(/40/);
    fill(el, '#en-partner', 'iván sanz');
    await settle(fixture);
    expect(said(el)).toMatch(/35/);
  });

  it('starts from the role they danced before', async () => {
    const { fixture, el } = await render();
    choose(el, '#en-class', 'Lindy Hop');
    await settle(fixture);
    expect(textOf(el.querySelector('#en-role')!)).toContain('roles.follower');
  });

  it('says that the class is over its limit, and enrols in it all the same', async () => {
    const { el, api, fixture } = await render();
    const note = () => el.querySelector('[data-testid=full-class]');
    api.termOverview.mockResolvedValue({
      term: running,
      classes: [classWithCounts({ capacity: 9 })],
    });
    choose(el, '#en-term', 'Next');
    await settle(fixture);
    expect(note()).toBeNull();
    choose(el, '#en-class', 'Lindy');
    await settle(fixture);
    expect(note()!.textContent).toContain('enrolments.overCapacity');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalled();
  });

  it('sends a chosen first day', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#en-class', 'Tango');
    fill(el, '#en-from', today);
    fixture.detectChanges();
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(expect.objectContaining({ starts_on: today }));
  });

  it('enrols without a role in other classes', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#en-class', 'Tango');
    fixture.detectChanges();
    expect(el.querySelector('#en-role')).toBeNull();
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(
      expect.objectContaining({ dance_class_id: 12, role: null }),
    );
  });

  it('switches term', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#en-term', 'Next');
    await settle(fixture);
    expect(api.termOverview).toHaveBeenLastCalledWith(8);
    expect(optionsOf(el, '#en-class').join()).toContain('21:00');
  });

  it('does nothing until a class is picked', async () => {
    const { fixture, el, api } = await render();
    expect(findButton(el, 'common.add').hasAttribute('disabled')).toBe(true);
    submit(el);
    await settle(fixture);
    expect(api.enrol).not.toHaveBeenCalled();
  });

  it('shows why the enrolment failed', async () => {
    const { fixture, el, api, ref } = await render();
    api.enrol.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Already enrolled' } }),
    );
    choose(el, '#en-class', 'Lindy Hop');
    fixture.detectChanges();
    clickButton(el, 'common.add');
    await settle(fixture);
    expect(textOf(el)).toContain('Already enrolled');
    expect(ref.close).not.toHaveBeenCalled();
  });

  it('works when there are no terms yet, and closes on cancel', async () => {
    const { el, api, ref } = await render([]);
    expect(api.termOverview).not.toHaveBeenCalled();
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalled();
  });

  it('offers to try again when the terms or the classes could not be loaded', async () => {
    const { fixture, el, api } = await render(new Error('x'));
    expect(textOf(el)).toContain('common.loadFailed');
    api.termOverview.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    // The terms came; now it is the classes of this one.
    expect(textOf(el.querySelector('#en-term')!)).toContain('Now');
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).not.toContain('common.loadFailed');
    expect(optionsOf(el, '#en-class').join()).toContain('Lindy Hop');
  });
});
