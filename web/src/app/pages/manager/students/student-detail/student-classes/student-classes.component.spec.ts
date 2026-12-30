import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../../../core/school-clock.service';
import { Enrolment } from '../../../../../core/school.model';
import { classSummary, enrolment, term } from '../../../../../../testing/fixtures';
import { choose, clickButton, provideTestApp, textOf } from '../../../../../../testing/providers';
import { StudentClassesComponent } from './student-classes.component';

describe('StudentClassesComponent', () => {
  function render(items: Enrolment[], inputs: Record<string, unknown> = {}) {
    TestBed.configureTestingModule({
      imports: [StudentClassesComponent],
      providers: [provideTestApp()],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-21T12:00:00Z'));
    const fixture = TestBed.createComponent(StudentClassesComponent);
    fixture.componentRef.setInput('items', items);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    const removed: Enrolment[] = [];
    fixture.componentInstance.remove.subscribe((e) => removed.push(e));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      component: fixture.componentInstance,
      removed,
      rows: [...el.querySelectorAll<HTMLElement>('[data-testid=student-class]')],
    };
  }

  it('shows each class with its day, time, room and role', () => {
    const { rows } = render([
      enrolment(),
      enrolment({ id: 41, role: null, class: classSummary({ weekday: 4, starts_at: '20:30' }) }),
    ]);
    expect(rows.length).toBe(2);
    expect(textOf(rows[0])).toMatch(/19:00.*roles\.leader/);
    expect(rows[0].querySelector<HTMLElement>('.tint')!.style.getPropertyValue('--tint')).not.toBe(
      '',
    );
    // A class without roles names none.
    expect(textOf(rows[1])).toContain('20:30');
    expect(textOf(rows[1])).not.toContain('roles.');
  });

  it('says the dates of the ones that do not cover the whole term, and fades the ended', () => {
    const { rows } = render([
      enrolment({ id: 1, starts_on: '2026-10-05' }),
      enrolment({ id: 2, ends_on: '2026-10-01' }),
      enrolment({ id: 3, starts_on: '2099-01-02', ends_on: '2099-02-01' }),
      enrolment({ id: 4 }),
    ]);
    expect(textOf(rows[0])).toContain('enrolments.fromDate');
    expect(textOf(rows[1])).toContain('enrolments.leftOn');
    expect(rows[1].className).toContain('opacity-60');
    expect(textOf(rows[2])).toMatch(/enrolments\.fromDate\s*·\s*enrolments\.untilDate/);
    expect(textOf(rows[3])).not.toContain('enrolments.');
    expect(rows[3].className).not.toContain('opacity-60');
  });

  it('says that the role changed when they are still in the class', () => {
    const { rows } = render([
      enrolment({ id: 1, role: 'follower', starts_on: '2026-12-01' }),
      enrolment({ id: 2, role: 'leader', ends_on: '2026-11-30' }),
    ]);
    expect(textOf(rows[1])).toContain('enrolments.changedRole');
  });

  it('asks to take them out of a class, or to delete one that ended', () => {
    const ended = enrolment({ id: 2, ends_on: '2026-10-01' });
    const { rows, removed } = render([enrolment({ id: 1 }), ended]);
    clickButton(rows[0], 'enrolments.remove');
    clickButton(rows[1], 'enrolments.deleteEnded');
    expect(removed.map((e) => e.id)).toEqual([1, 2]);
  });

  const solo = classSummary({
    discipline: { id: 2, name: 'Tango', partnered: false, colour: null },
  });

  const prices = [
    { price_unit: 'month' as const, price: 40 },
    { price_unit: 'quarter' as const, price: 110 },
  ];

  it('changes the role, the price option and the dates when editable', () => {
    const { rows, component } = render([enrolment({ price_unit: 'quarter' })], {
      editable: true,
      terms: [term({ price_unit: 'month', prices })],
    });
    const seen: unknown[] = [];
    component.changeRole.subscribe(({ e, role }) => seen.push([e.id, role]));
    component.changePlan.subscribe(({ e, unit }) => seen.push([e.id, unit]));
    component.editDates.subscribe((e) => seen.push(e.id));
    expect(textOf(rows[0].querySelector<HTMLElement>('[data-testid=plan]')!)).toContain('quarter');
    choose(rows[0], '[data-testid=role]', 'roles.follower');
    choose(rows[0], '[data-testid=plan]', 'setup.term.units.month');
    clickButton(rows[0], 'enrolments.datesTitle');
    expect(seen).toEqual([[40, 'follower'], [40, 'month'], 40]);
  });

  it('has the move button on every row, and shows the only price there is', () => {
    const { rows, component } = render(
      [enrolment({ id: 1 }), enrolment({ id: 2, ends_on: '2026-10-01' })],
      { editable: true, terms: [term({ price_unit: 'month', prices: prices.slice(0, 1) })] },
    );
    const moved: number[] = [];
    component.move.subscribe((e) => moved.push(e.id));
    const buttons = rows.map((r) =>
      r.querySelector<HTMLButtonElement>('[aria-label="enrolments.move"]')!,
    );
    expect(buttons.map((b) => b.disabled)).toEqual([false, true]);
    buttons[0].click();
    expect(moved).toEqual([1]);
    expect(textOf(rows[0].querySelector<HTMLElement>('[data-testid=price]')!)).toContain(
      'setup.term.per.month',
    );
    expect(rows[1].querySelector('[data-testid=price]')).toBeNull();
  });

  it('shows whoever has a partner their half of the price for a couple', () => {
    const partner = { couple_id: 1, user_id: 21, name: 'Iván' };
    const couple = [
      { price_unit: 'month' as const, price: 40, couple_price: 70 },
      { price_unit: 'quarter' as const, price: 110, couple_price: 200 },
    ];
    const { rows } = render([enrolment({ partner }), enrolment({ id: 41, partner: null })], {
      editable: true,
      terms: [term({ price_unit: 'month', prices: couple })],
    });
    const plans = rows.map((r) => textOf(r.querySelector<HTMLElement>('[data-testid=plan]')!));
    expect(plans[0]).toContain('35');
    expect(plans[1]).toContain('40');
  });

  it('offers only what applies: no role without partners, no price with one, only dates once ended', () => {
    const { rows } = render(
      [
        enrolment({ id: 1, role: null, class: solo }),
        enrolment({ id: 2, ends_on: '2026-10-01' }),
        enrolment({ id: 3 }),
      ],
      { editable: true, terms: [term({ price_unit: 'month', prices: prices.slice(0, 1) })] },
    );
    expect(rows.map((r) => r.querySelectorAll('app-select').length)).toEqual([0, 0, 1]);
    expect(textOf(rows[1])).toContain('roles.leader');
    for (const row of rows)
      expect(row.querySelector('[aria-label="enrolments.datesTitle"]')).not.toBeNull();
  });

  it('changes nothing unless editable', () => {
    const { rows } = render([enrolment()], { terms: [term({ price_unit: 'month', prices })] });
    expect(rows[0].querySelector('app-select')).toBeNull();
    expect(rows[0].querySelector('[aria-label="enrolments.datesTitle"]')).toBeNull();
  });

  it('shows the partner, and opens them or offers one when editable', () => {
    const partner = { couple_id: 5, user_id: 21, name: 'Iván' };
    const read = render([enrolment({ partner }), enrolment({ id: 41 })]);
    expect(textOf(read.rows[0])).toContain('partners.with');
    expect(read.rows[0].querySelector('[data-testid=partner]')).toBeNull();
    expect(textOf(read.rows[1])).not.toContain('partners.');
    TestBed.resetTestingModule();
    const { rows, component } = render(
      [
        enrolment({ id: 1, partner }),
        enrolment({ id: 2 }),
        enrolment({ id: 3, partner, ends_on: '2026-10-01' }),
        enrolment({ id: 4, role: null, class: solo }),
      ],
      { editable: true },
    );
    const opened: number[] = [];
    component.editPartner.subscribe((e) => opened.push(e.id));
    clickButton(rows[0], 'partners.with');
    clickButton(rows[1], 'partners.add');
    clickButton(rows[0], 'partners.options');
    expect(opened).toEqual([1, 2, 1]);
    expect(textOf(rows[2])).not.toContain('partners.');
    expect(rows[3].querySelector('[aria-label="partners.add"]')).toBeNull();
  });

  it('lets someone without a role be given one, as when their class got partners', () => {
    const { rows, component } = render([enrolment({ role: null })], { editable: true });
    const seen: unknown[] = [];
    component.changeRole.subscribe(({ role }) => seen.push(role));
    const partner = rows[0].querySelector<HTMLButtonElement>('[aria-label="partners.add"]')!;
    expect(partner.disabled).toBe(true);
    choose(rows[0], '[data-testid=role]', 'roles.follower');
    expect(seen).toEqual(['follower']);
  });

  it('says which prices a bundle takes the place of', () => {
    const month = { price_unit: 'month' as const };
    const inClass = (id: number, over: Partial<Enrolment> = {}) =>
      enrolment({ id, dance_class_id: id, ...over });
    const bundled = (items: Enrolment[], over: Parameters<typeof term>[0] = {}) => {
      TestBed.resetTestingModule();
      const { rows } = render(items, {
        editable: true,
        terms: [
          term({
            ...month,
            prices: [{ ...month, price: 40 }],
            bundles: [{ name: 'Two', classes: 2, ...month, price: 60 }],
            ...over,
          }),
        ],
      });
      return rows.map((r) => !!r.querySelector('[data-testid=bundled]'));
    };
    expect(bundled([inClass(1), inClass(2)])).toEqual([true, true]);
    expect(bundled([inClass(1)])).toEqual([false]);
    // Two rows of one class, as after a change of role, are one class.
    expect(bundled([inClass(1), enrolment({ id: 9, dance_class_id: 1 })])).toEqual([false, false]);
    expect(bundled([inClass(1), inClass(2, { ends_on: '2026-10-01' })])).toEqual([false, false]);
    expect(
      bundled([inClass(1), inClass(2), inClass(3)], {
        class_prices: [{ dance_class_id: 3, ...month, price: 55 }],
      }),
    ).toEqual([true, true, false]);
  });
});
