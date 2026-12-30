import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { absence, enrolment, studentSession } from '../../../../testing/fixtures';
import { myPartnerRequests, partnerRequest } from '../../../../testing/partners.fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { myClass, myClasses, pastClass } from '../../../../testing/student-classes.fixtures';
import { myWaitlistEntry } from '../../../../testing/waitlist.fixtures';
import { StudentClassesComponent } from './student-classes.component';
import { SchoolClockService } from '../../../core/school-clock.service';
import { AwayService } from '../away/away.service';

describe('StudentClassesComponent', () => {
  async function render(list: StandIns<StudentApiService>['myClasses'], answers: unknown[] = []) {
    const api = mockService(StudentApiService, {
      myClasses: list,
      partnerRequests: myPartnerRequests({ received: [partnerRequest({ from: 'Ana' })] }),
      reportAbsence: { data: absence() },
      withdrawAbsence: {},
      waitlists: { data: [myWaitlistEntry()], can_join: true, full: [] },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentClassesComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(StudentClassesComponent);
    fixture.detectChanges();
    const waiting = !!fixture.nativeElement.querySelector('app-list-skeleton');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, waiting, api: api.mock, notify: notify.mock };
  }

  it('lists the classes by term, those they took before, and who asks to be their partner', async () => {
    const spring = enrolment({
      id: 41,
      term_id: 8,
      term: { ...enrolment().term!, name: 'Spring' },
    });
    const { el, waiting } = await render(
      myClasses({ current: [myClass(), myClass({ enrolment: spring })] }),
    );
    expect(waiting).toBe(true);
    expect([...el.querySelectorAll('h2')].map((h) => textOf(h).trim())).toEqual([
      'partners.asksYou',
      'Autumn',
      'Spring',
      'waitlist.mine',
      'myClasses.past',
    ]);
    expect(el.querySelectorAll('[data-testid="class-card"]').length).toBe(2);
    // What they can do comes right under the requests, before the classes.
    const nav = el.querySelector('nav')!;
    const after = Node.DOCUMENT_POSITION_FOLLOWING;
    const ask = el.querySelector('[data-testid="partner-ask"]')!;
    expect(ask.compareDocumentPosition(nav) & after).toBeTruthy();
    const card = el.querySelector('[data-testid="class-card"]')!;
    expect(nav.compareDocumentPosition(card) & after).toBeTruthy();
    const past = el.querySelector<HTMLElement>('[data-testid="past-classes"]')!;
    expect(past.querySelector('a')!.getAttribute('href')).toBe('/student/classes/12?term=3');
    expect(textOf(past)).toContain('Spring · ene – jun 2026');
  });

  it('does not say the months of a term twice', async () => {
    const term = { id: 3, name: 'Enero – junio 2026' };
    const { el } = await render(myClasses({ past: [pastClass({ term })] }));
    const past = el.querySelector<HTMLElement>('[data-testid="past-classes"] h3')!;
    expect(textOf(past).trim()).toBe('Enero – junio 2026');
  });

  it('says that nothing counted in a past class spent on a pause', async () => {
    const none = { held: 0, danced: 0, attendance: null, minutes: 0 };
    const { el } = await render(myClasses({ past: [pastClass(none)] }));
    const past = textOf(el.querySelector('[data-testid="past-classes"]')!);
    expect(past).toContain('myClasses.noneCounted');
    expect(past).not.toContain('myClasses.danced');
  });

  it('reports an absence from a card after asking, and withdraws one', async () => {
    const reported = studentSession({
      id: 3,
      absence: { id: 9, late: false, noticed_at: '2026-12-21T10:00:00Z' },
      can_withdraw: true,
    });
    const { fixture, el, api } = await render(
      myClasses({
        current: [myClass(), myClass({ enrolment: enrolment({ id: 41 }), next: reported })],
      }),
      [false, true],
    );
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.myClasses).toHaveBeenCalledTimes(1);
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.reportAbsence).toHaveBeenCalledWith(100);
    clickButton(el, 'absences.withdraw');
    await settle(fixture);
    expect(api.withdrawAbsence).toHaveBeenCalledWith(3);
    expect(api.myClasses).toHaveBeenCalledTimes(3);
  });

  it('welcomes a student without classes', async () => {
    const { el } = await render(myClasses({ current: [], past: [] }));
    expect(textOf(el)).toContain('student.noClassesHelp');
    expect(el.querySelector('[data-testid="past-classes"]')).toBeNull();
  });

  it('says when they cannot be loaded', async () => {
    const { el } = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('myClasses.failed');
    expect(textOf(el)).toContain('common.tryAgain');
  });

  it("loads again after saying they'll be away", async () => {
    const { fixture, el, api } = await render(myClasses());
    const open = vi
      .spyOn(TestBed.inject(AwayService), 'open')
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true);
    const button = el.querySelector<HTMLElement>('[data-testid="away"]')!;
    api.myClasses.mockClear();
    button.click();
    await settle(fixture);
    expect(api.myClasses).not.toHaveBeenCalled();
    button.click();
    await settle(fixture);
    expect(open).toHaveBeenCalledTimes(2);
    expect(api.myClasses).toHaveBeenCalled();
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render(myClasses());
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.myClasses).toHaveBeenCalledTimes(2);
    expect(api.partnerRequests).toHaveBeenCalledTimes(2);
  });
});
