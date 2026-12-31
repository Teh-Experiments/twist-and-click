import { TestBed } from '@angular/core/testing';
import { classSummary, enrolment, student, studentList } from '../../../../testing/fixtures';
import {
  choose,
  clickButton,
  fill,
  findButton,
  mockService,
  mockServices,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { CouplesApiService } from '../../../core/couples-api.service';
import { StudentsApiService } from '../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../core/enrolments-api.service';
import { Enrolment } from '../../../core/school.model';
import { PartnerDialogComponent } from './partner-dialog.component';

describe('PartnerDialogComponent', () => {
  const people = [
    student(),
    student({ id: 21, name: 'Iván Sanz', email: 'ivan@example.com' }),
    student({ id: 22, name: 'Isabel Mora', email: 'isa@example.com' }),
    student({ id: 23, name: 'Luis Gil', email: 'luis@example.com' }),
    student({ id: 24, name: 'Marta Rey', email: 'marta@example.com' }),
  ];

  async function render(own: Partial<Enrolment> = {}, over: Record<string, unknown> = {}) {
    const mine = enrolment(own);
    const api = mockServices([StudentsApiService, EnrolmentsApiService], {
      list: studentList(people),
      roster: {
        data: [
          mine,
          enrolment({ id: 41, user_id: 21, role: 'follower' }),
          enrolment({ id: 42, user_id: 22, role: 'leader' }),
          enrolment({
            id: 43,
            user_id: 23,
            role: 'follower',
            partner: { couple_id: 6, user_id: 29, name: 'Otra' },
          }),
        ],
      },
      enrol: UNUSED,
      ...over,
    });
    const couples = mockService(CouplesApiService, {
      link: UNUSED,
      unlink: UNUSED,
      swapRoles: UNUSED,
    });
    const dialog = provideDialog({ enrolment: mine, danceClass: classSummary(), name: 'Eva Ruiz' });
    TestBed.configureTestingModule({
      imports: [PartnerDialogComponent],
      providers: [provideTestApp(), api.provider, couples.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(PartnerDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      couples: couples.mock,
      ref: dialog.ref,
    };
  }

  const button = (el: HTMLElement) => findButton(el, 'partners.link') as HTMLButtonElement;

  it('links someone who is already in the class', async () => {
    const { el, fixture, couples, ref } = await render();
    submit(el);
    await settle(fixture);
    expect(couples.link).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.required');
    fill(el, '#partner-search', 'iván');
    await settle(fixture);
    expect(textOf(el)).toContain('partners.alreadyIn');
    expect(el.querySelector('#partner-role')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(couples.link).toHaveBeenCalledWith({
      dance_class_id: 10,
      term_id: 7,
      user_id: 20,
      partner_id: 21,
    });
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('enrols someone new in a role that goes with the student’s', async () => {
    const { el, fixture, api } = await render();
    fill(el, '#partner-search', 'marta');
    await settle(fixture);
    expect(textOf(el)).toContain('partners.willEnrol');
    // The student leads: their partner follows, or dances both.
    expect(optionsOf(el, '#partner-role')).toEqual(['roles.follower', 'roles.both']);
    choose(el, '#partner-role', 'roles.both');
    submit(el);
    await settle(fixture);
    expect(api.enrol).toHaveBeenCalledWith({
      user_id: 20,
      dance_class_id: 10,
      term_id: 7,
      role: 'leader',
      partner: { user_id: 24, role: 'both' },
    });
  });

  it('refuses two of the same role, and does not offer who has a partner', async () => {
    const { el, fixture } = await render();
    fill(el, '#partner-search', 'isabel');
    await settle(fixture);
    expect(el.querySelector('[data-testid=partner-clash]')).not.toBeNull();
    expect(button(el).disabled).toBe(true);
    fill(el, '#partner-search', 'luis');
    await settle(fixture);
    expect(textOf(el)).toContain('partners.noMatch');
    clickButton(el, 'common.cancel');
  });

  it('swaps the roles of a couple, or unlinks them', async () => {
    const { el, fixture, couples, api, ref } = await render({
      partner: { couple_id: 5, user_id: 21, name: 'Iván Sanz' },
    });
    expect(api.list).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('partners.together');
    clickButton(el, 'partners.swap');
    await settle(fixture);
    expect(couples.swapRoles).toHaveBeenCalledWith(5);
    expect(ref.close).toHaveBeenCalledWith(true);
    couples.unlink.mockRejectedValueOnce(new Error('down'));
    clickButton(el, 'partners.unlink');
    await settle(fixture);
    expect(couples.unlink).toHaveBeenCalledWith(5);
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(ref.close).toHaveBeenCalledTimes(1);
  });

  it('says when the students cannot be loaded', async () => {
    const { el } = await render({}, { list: vi.fn().mockRejectedValue(new Error('down')) });
    expect(el.querySelector('[role=alert]')).not.toBeNull();
  });
});
