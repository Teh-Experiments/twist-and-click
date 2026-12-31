import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { ClassWithCounts, Term } from '../../../../core/school.model';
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
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
  later,
} from '../../../../../testing/providers';
import { CouplesService } from '../../../../shared/partners/couples.service';
import { RosterComponent } from './roster.component';

/** They led in the class's discipline before. */
const leads = [{ discipline_id: classSummary().discipline.id, role: 'leader' as const }];

@Component({
  imports: [RosterComponent],
  template: `<app-roster
    [danceClass]="danceClass()"
    [termId]="termId()"
    [students]="students"
    [version]="version()"
    [term]="term()"
    (changed)="changed()"
  />`,
})
class Host {
  danceClass = signal<ClassWithCounts>(classWithCounts());
  termId = signal(7);
  version = signal(0);
  term = signal<Term | undefined>(undefined);
  students = [
    student(),
    student({ id: 21, name: 'Iván Sanz', email: 'ivan@example.com', roles: leads }),
    student({ id: 22, name: 'Isabel Mora', email: 'isa@example.com', active: false }),
    student({ id: 23, name: 'Inés Vidal', email: 'ines@example.com' }),
    student({ id: 24, name: 'Inés', email: 'ines2@example.com', roles: leads }),
  ];
  changes = 0;

  /** As the page does: the list loads again. */
  changed() {
    this.changes++;
    this.version.update((v) => v + 1);
  }
}

describe('RosterComponent', () => {
  async function render(
    roster = vi.fn().mockResolvedValue({ data: [enrolment()] }),
    dialogs = mockDialogs(),
  ) {
    const api = mockService(EnrolmentsApiService, {
      roster,
      enrol: UNUSED,
      changePlan: UNUSED,
      changeDates: UNUSED,
    });
    const couples = mockService(CouplesService, {
      edit: true,
      changeRole: true,
      remove: true,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        provideTestApp(),
        api.provider,
        couples.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      host: fixture.componentInstance,
      api: api.mock,
      couples: couples.mock,
      notify: notify.mock,
    };
  }

  const type = (el: HTMLElement, text: string) => {
    const input = el.querySelector<HTMLInputElement>('form input')!;
    input.value = text;
    input.dispatchEvent(new Event('input'));
  };

  it('shows and changes how each student pays when the term offers more than one price', async () => {
    const roster = vi.fn().mockResolvedValue({
      data: [
        enrolment({ id: 30, price_unit: 'quarter' }),
        enrolment({ id: 31, user_id: 21, price_unit: 'month' }),
      ],
    });
    const { fixture, el, host, api } = await render(roster);
    expect(el.querySelector('[data-testid=plan]')).toBeNull();
    host.term.set(
      term({
        price_unit: 'month',
        prices: [
          { price_unit: 'month', price: 40 },
          { price_unit: 'quarter', price: 110 },
        ],
        class_prices: [{ dance_class_id: 10, price_unit: 'month', price: 55 }],
      }),
    );
    await settle(fixture);
    const plans = [...el.querySelectorAll<HTMLElement>('[data-testid=plan]')];
    // Each with its price; this class has its own by the month.
    expect(plans.map((p) => textOf(p).trim())).toEqual([
      expect.stringMatching(/^setup\.term\.units\.quarter · .*110/),
      expect.stringMatching(/^setup\.term\.units\.month · .*55/),
    ]);
    choose(plans[0].parentElement!, '[data-testid=plan]', 'setup.term.units.month');
    await settle(fixture);
    expect(api.changePlan).toHaveBeenCalledWith(30, 'month');
    expect(host.changes).toBe(1);
  });

  it('gives whoever has a partner their half of the price for a couple', async () => {
    const partner = { couple_id: 1, user_id: 21, name: 'Iván' };
    const roster = vi.fn().mockResolvedValue({
      data: [
        enrolment({ id: 30, price_unit: 'month', partner }),
        enrolment({ id: 31, user_id: 22, price_unit: 'month', partner: null }),
      ],
    });
    const { fixture, el, host } = await render(roster);
    host.term.set(
      term({
        price_unit: 'month',
        prices: [
          { price_unit: 'month', price: 40, couple_price: 70 },
          { price_unit: 'quarter', price: 110, couple_price: 200 },
        ],
      }),
    );
    await settle(fixture);
    const plans = [...el.querySelectorAll<HTMLElement>('[data-testid=plan]')];
    expect(plans.map((p) => textOf(p).trim())).toEqual([
      expect.stringMatching(/ · .*35/),
      expect.stringMatching(/ · .*40/),
    ]);
  });

  it('lists who is enrolled', async () => {
    const { el, api } = await render();
    expect(api.roster).toHaveBeenCalledWith(10, 7);
    expect(textOf(el)).toContain('Eva Ruiz');
  });

  it('finds active students not yet enrolled and adds one with a role', async () => {
    const { fixture, el, host, api } = await render();
    type(el, 'i');
    await settle(fixture);
    const suggestions = [...el.querySelectorAll('form [role=option]')].map((b) => b.textContent);
    expect(suggestions.join()).toContain('Iván Sanz');
    expect(suggestions.join()).toContain('Inés Vidal');
    expect(suggestions.join()).not.toContain('Isabel');
    expect(suggestions.join()).not.toContain('Eva');
    expect(textOf(el)).toContain('enrolments.pickOne');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(true);
    clickButton(el, 'Iván Sanz');
    await settle(fixture);
    choose(el, 'form app-select', 'roles.leader');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith({
      user_id: 21,
      dance_class_id: 10,
      term_id: 7,
      role: 'leader',
    });
    expect(host.changes).toBe(1);
  });

  it('keeps whoever is looked for while another is being added', async () => {
    const { fixture, el, api } = await render();
    type(el, 'i');
    await settle(fixture);
    clickButton(el, 'Iván Sanz');
    await settle(fixture);
    choose(el, 'form app-select', 'roles.leader');
    const saving = later<unknown>();
    api.enrol.mockReturnValueOnce(saving.promise as never);
    submit(el);
    fixture.detectChanges();
    type(el, 'Inés');
    saving.resolve({});
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('form input')!.value).toBe('Inés');
  });

  it('starts from the role they usually dance, and asks for one when it is not known', async () => {
    const { fixture, el, api } = await render();
    const send = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    type(el, 'ines@');
    await settle(fixture);
    expect(textOf(el.querySelector('form app-select')!)).toContain('enrolments.pickRole');
    expect(send.disabled).toBe(true);
    type(el, 'ivan@');
    await settle(fixture);
    expect(send.disabled).toBe(false);
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 21, role: 'leader' }),
    );
  });

  it("shows each student's initials and a stripe in their role's colour", async () => {
    const roster = vi.fn().mockResolvedValue({
      data: [
        enrolment({ id: 30 }),
        enrolment({ id: 31, role: 'follower' }),
        enrolment({ id: 32, role: 'both' }),
      ],
    });
    const { fixture, el, host } = await render(roster);
    const rows = [...el.querySelectorAll<HTMLElement>('ul li')];
    expect(rows[0].querySelector('span.size-8')!.textContent!.trim()).toBe('ER');
    const stripes = () =>
      [...el.querySelectorAll('[data-testid="role-stripe"]')].map((s) =>
        ['bg-chart-5', 'bg-chart-4', 'bg-muted-foreground/30'].find((c) => s.classList.contains(c)),
      );
    expect(stripes()).toEqual(['bg-chart-5', 'bg-chart-4', 'bg-muted-foreground/30']);

    host.danceClass.set(
      classWithCounts({
        ...classSummary({ discipline: { id: 2, name: 'Tango', partnered: false, colour: null } }),
      }),
    );
    await settle(fixture);
    expect(stripes()).toEqual([]);
  });

  it('adds without a role to classes without partner roles', async () => {
    const { fixture, el, host, api } = await render();
    host.danceClass.set(
      classWithCounts({
        ...classSummary({ discipline: { id: 2, name: 'Tango', partnered: false, colour: null } }),
      }),
    );
    await settle(fixture);
    type(el, 'ivan@');
    await settle(fixture);
    // Only one student matches, so it is picked without clicking.
    expect(textOf(el)).toContain('Iván Sanz · ivan@example.com');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith(expect.objectContaining({ role: null }));
  });

  it('picks an exact name among several matches, and says when nobody matches', async () => {
    const { fixture, el } = await render();
    type(el, 'inés');
    await settle(fixture);
    expect(textOf(el)).toContain('Inés · ines2@example.com');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);
    type(el, 'zzz');
    await settle(fixture);
    expect(textOf(el)).toContain('enrolments.noMatch');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(true);
  });

  it('moves through the suggestions with the arrow keys and picks with Enter', async () => {
    const { fixture, el } = await render();
    const input = el.querySelector<HTMLInputElement>('form input')!;
    const key = (k: string) => input.dispatchEvent(new KeyboardEvent('keydown', { key: k }));
    type(el, 'i');
    await settle(fixture);
    const options = () => [...el.querySelectorAll('[role=option]')];
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    key('ArrowUp');
    await settle(fixture);
    expect(options().at(-1)!.getAttribute('aria-selected')).toBe('true');
    key('ArrowDown');
    key('ArrowDown');
    await settle(fixture);
    expect(options()[1].getAttribute('aria-selected')).toBe('true');
    key('Escape');
    key('Enter');
    await settle(fixture);
    expect(el.querySelector('[role=listbox]')).toBeNull();
    expect(textOf(el)).toContain('@example.com');
    // Keys do nothing once a student is picked.
    key('ArrowDown');
    await settle(fixture);
    expect(el.querySelector('[role=listbox]')).toBeNull();
  });

  it('shows placeholder rows until the class has loaded', async () => {
    let resolve!: (v: unknown) => void;
    const { fixture, el } = await render(vi.fn(() => new Promise((r) => (resolve = r))));
    expect(el.querySelector('[aria-busy=true]')).not.toBeNull();
    expect(el.querySelector('form')).toBeNull();
    resolve({ data: [enrolment()] });
    await settle(fixture);
    expect(el.querySelector('[aria-busy=true]')).toBeNull();
    expect(el.querySelector('form')).not.toBeNull();
  });

  it('does not add before a student is picked', async () => {
    const { fixture, api } = await render();
    await fixture.debugElement.children[0].componentInstance.add();
    expect(api.enrol).not.toHaveBeenCalled();
  });

  it('changes a role and removes a student', async () => {
    const { fixture, el, couples, host } = await render();
    choose(el, 'li app-select', 'roles.both');
    await settle(fixture);
    expect(couples.changeRole).toHaveBeenCalledWith(enrolment(), 'both');
    clickButton(el, 'enrolments.remove');
    await settle(fixture);
    expect(couples.remove).toHaveBeenCalledWith(enrolment(), 'Eva Ruiz');
    expect(host.changes).toBe(2);
  });

  it('shows dates, fades students who left and lets them be added again', async () => {
    const { fixture, el } = await render(
      vi.fn().mockResolvedValue({
        data: [
          enrolment({ starts_on: '2026-10-05', ends_on: '2099-01-01' }),
          enrolment({
            id: 41,
            user_id: 21,
            student: { id: 21, name: 'Iván Sanz', email: 'ivan@example.com', active: true },
            ends_on: '2026-10-01',
          }),
        ],
      }),
    );
    const text = textOf(el);
    expect(text).toContain('enrolments.fromDate');
    expect(text).toContain('enrolments.untilDate');
    expect(text).toContain('enrolments.leftOn');
    expect(el.querySelectorAll('li.opacity-60').length).toBe(1);
    type(el, 'ivan@');
    await settle(fixture);
    expect(textOf(el)).toContain('Iván Sanz · ivan@example.com');
  });

  it('says of someone in both roles that they changed, not that they left', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue({
        data: [
          enrolment({ id: 1, role: 'follower' }),
          enrolment({ id: 2, role: 'leader', ends_on: '2020-10-01' }),
        ],
      }),
    );
    expect(textOf(el)).toContain('enrolments.changedRole');
    expect(textOf(el)).not.toContain('enrolments.leftOn');
  });

  it('corrects the dates', async () => {
    const { fixture, el, api, host } = await render(
      undefined,
      formDialogs({ starts_on: '2026-09-08', ends_on: '' }, undefined),
    );
    clickButton(el, 'enrolments.datesTitle');
    await settle(fixture);
    expect(api.changeDates).toHaveBeenCalledWith(40, {
      starts_on: '2026-09-08',
      ends_on: null,
    });
    expect(host.changes).toBe(1);
    clickButton(el, 'enrolments.datesTitle');
    await settle(fixture);
    expect(host.changes).toBe(1);
  });

  it('reloads when the page says enrolments changed elsewhere', async () => {
    const { fixture, host, api } = await render();
    host.version.set(1);
    await settle(fixture);
    expect(api.roster).toHaveBeenCalledTimes(2);
  });

  it('reports failures and says when the class is empty', async () => {
    const { fixture, el, couples, notify } = await render(vi.fn().mockResolvedValue({ data: [] }));
    expect(textOf(el)).toContain('enrolments.emptyClass');
    couples.remove.mockRejectedValue(new Error('x'));
    await fixture.debugElement.children[0].componentInstance.remove(enrolment());
    expect(notify.error).toHaveBeenCalledTimes(1);
  });

  it('offers to try again when the students could not be loaded', async () => {
    const roster = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ data: [] });
    const { fixture, el } = await render(roster);
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('enrolments.emptyClass');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('enrolments.emptyClass');
  });

  it('never shows one term the students of another', async () => {
    const answers = new Map<number, (v: unknown) => void>();
    const roster = vi.fn((_: number, id: number) => new Promise((r) => answers.set(id, r)));
    const { fixture, el, host } = await render(roster as never);
    const first = host.termId();
    host.termId.set(first + 1);
    await settle(fixture);
    answers.get(first + 1)!({ data: [] });
    answers.get(first)!({ data: [enrolment()] });
    await settle(fixture);
    expect(textOf(el)).toContain('enrolments.emptyClass');
  });

  it('adds two students together', async () => {
    const { fixture, el, api, host } = await render();
    type(el, 'ivan@');
    clickButton(el, 'partners.withPartner');
    await settle(fixture);
    const send = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    // The second box is open: a partner is needed.
    expect(send.disabled).toBe(true);
    await fixture.debugElement.children[0].componentInstance.add();
    expect(api.enrol).not.toHaveBeenCalled();
    const partner = el.querySelectorAll<HTMLInputElement>('form input')[1];
    partner.value = 'ines@';
    partner.dispatchEvent(new Event('input'));
    await settle(fixture);
    api.enrol.mockRejectedValueOnce(new Error('same role'));
    submit(el);
    await settle(fixture);
    // Refused: both stay in the boxes.
    expect(partner.value).toBe('ines@');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenLastCalledWith(
      expect.objectContaining({ user_id: 21, partner: { user_id: 23 } }),
    );
    expect(host.changes).toBe(2);
    expect(el.querySelectorAll('form input')).toHaveLength(1);
    expect(el.querySelector<HTMLInputElement>('form input')!.value).toBe('');
  });

  it('has the partner button on every row, whatever it opens', async () => {
    const partner = { couple_id: 5, user_id: 21, name: 'Iván Sanz' };
    const roster = vi.fn().mockResolvedValue({
      data: [
        enrolment({ partner }),
        enrolment({ id: 41, user_id: 23 }),
        enrolment({ id: 42, user_id: 24, ends_on: '2020-01-01' }),
      ],
    });
    const { fixture, el, couples } = await render(roster);
    const buttons = el.querySelectorAll<HTMLButtonElement>('[data-testid=partner-button]');
    expect([...buttons].map((b) => b.getAttribute('aria-label'))).toEqual([
      'partners.options',
      'partners.add',
      'partners.add',
    ]);
    // Someone who has left has nothing to change.
    expect([...buttons].map((b) => b.disabled)).toEqual([false, false, true]);
    buttons[0].click();
    await settle(fixture);
    expect(couples.edit).toHaveBeenCalledTimes(1);
  });

  it('shows each partner, changes them and takes out one of the two', async () => {
    const partner = { couple_id: 5, user_id: 21, name: 'Iván Sanz' };
    const roster = vi.fn().mockResolvedValue({
      data: [enrolment({ partner }), enrolment({ id: 41, user_id: 23 })],
    });
    const { fixture, el, host, couples } = await render(roster);
    const rows = el.querySelectorAll<HTMLElement>('ul li');
    expect(textOf(rows[0])).toContain('partners.with');
    clickButton(rows[0], 'partners.with');
    await settle(fixture);
    expect(couples.edit).toHaveBeenCalledWith(
      enrolment({ partner }),
      expect.objectContaining({ id: 10 }),
      'Eva Ruiz',
    );
    expect(host.changes).toBe(1);
    couples.edit.mockResolvedValue(false);
    clickButton(el, 'partners.add');
    await settle(fixture);
    expect(host.changes).toBe(1);
    clickButton(el, 'enrolments.remove');
    await settle(fixture);
    expect(couples.remove).toHaveBeenCalledWith(enrolment({ partner }), 'Eva Ruiz');
  });

  it('puts a dropdown back when its choice is refused or taken back', async () => {
    const { fixture, el, couples, host } = await render();
    const shown = () => textOf(el.querySelector('li app-select')!);
    const before = shown();
    couples.changeRole.mockResolvedValueOnce(false);
    choose(el, 'li app-select', 'roles.both');
    await settle(fixture);
    expect(shown()).toBe(before);
    couples.changeRole.mockRejectedValueOnce(new Error('no'));
    choose(el, 'li app-select', 'roles.both');
    await settle(fixture);
    expect(shown()).toBe(before);
    expect(host.changes).toBeLessThan(2);
  });

  it('waits for one change before taking the next, which would be lost', async () => {
    const two = [enrolment({ id: 30 }), enrolment({ id: 31, user_id: 21 })];
    const { fixture, el, couples } = await render(vi.fn().mockResolvedValue({ data: two }));
    let saved!: (ok: boolean) => void;
    couples.changeRole.mockReturnValueOnce(new Promise<boolean>((done) => (saved = done)));
    const second = () =>
      el.querySelector<HTMLButtonElement>('li:nth-child(2) app-select button')!.disabled;
    choose(el, 'li:nth-child(1) app-select', 'roles.follower');
    await settle(fixture);
    expect(second()).toBe(true);
    saved(true);
    await settle(fixture);
    expect(second()).toBe(false);
  });
});
