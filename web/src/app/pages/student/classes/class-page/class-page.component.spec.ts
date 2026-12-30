import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../../core/session.service';
import { StudentApiService } from '../../../../core/student-api.service';
import { StudentPartnersService } from '../../../../core/student-partners.service';
import { absence, enrolment, school } from '../../../../../testing/fixtures';
import { myPartnerRequests, partnerRequest } from '../../../../../testing/partners.fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import {
  heldDate,
  myClassDate,
  myClassDetail,
  myClassStats,
  scheduleChange,
} from '../../../../../testing/student-classes.fixtures';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ClassPageComponent } from './class-page.component';

describe('ClassPageComponent', () => {
  async function render(
    myClass: StandIns<StudentApiService>['myClass'],
    answers: unknown[] = [],
    term?: string,
  ) {
    const api = mockService(StudentApiService, {
      myClass,
      partnerRequests: myPartnerRequests(),
      reportAbsence: { data: absence() },
      withdrawAbsence: {},
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ClassPageComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(ClassPageComponent);
    fixture.componentRef.setInput('id', '10');
    fixture.componentRef.setInput('term', term);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const part = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    return { fixture, el, part, api: api.mock, notify: notify.mock };
  }

  it('says when its day, time or room is going to change', async () => {
    const { part } = await render(myClassDetail({ change: scheduleChange }));
    expect(textOf(part('change')!)).toContain('myClasses.changes');
  });

  it('shows the figures, the dates, the partner and every term', async () => {
    const { el, part, api } = await render(myClassDetail());
    expect(api.myClass).toHaveBeenCalledWith(10, undefined);
    expect(textOf(el.querySelector('h1')!)).toContain('Lindy Hop · Beginners');
    const figures = [...part('figures')!.querySelectorAll('dd')].map((d) => d.textContent);
    expect(figures).toEqual(['78%', '7 h', '1', '1', '3']);
    expect(textOf(part('class-stats')!)).toContain('myClasses.ring');
    expect(textOf(part('partner-card')!)).toContain('partners.ask');
    const terms = [...part('class-terms')!.querySelectorAll('a')];
    expect(terms.map((a) => a.getAttribute('aria-current'))).toEqual(['true', null]);
    expect(terms[1].getAttribute('href')).toContain('term=6');
    expect(part('all-time')).not.toBeNull();
    expect(part('absence-limit')).toBeNull();
  });

  it('leaves the partner out when the school links partners itself, until there is something to say', async () => {
    const { fixture, part } = await render(myClassDetail());
    TestBed.inject(SessionService).school.set(school({ partner_requests: false }));
    await settle(fixture);
    expect(part('partner-card')).toBeNull();
    const { dance_class_id, term_id } = myClassDetail().enrolment;
    TestBed.inject(StudentPartnersService).accepted.set([
      partnerRequest({ dance_class_id, term_id, from: 'Ana', status: 'accepted' }),
    ]);
    await settle(fixture);
    expect(textOf(part('partner-card')!)).toContain('partners.waitingSchool');
    expect(textOf(part('partner-card')!)).not.toContain('myClasses.partnerHelp');
  });

  it('loads the term in the address, and another when it changes', async () => {
    const { fixture, api } = await render(myClassDetail(), [], '7');
    expect(api.myClass).toHaveBeenCalledWith(10, 7);
    fixture.componentRef.setInput('term', '6');
    fixture.detectChanges();
    await settle(fixture);
    expect(api.myClass).toHaveBeenLastCalledWith(10, 6);
  });

  it('reports and withdraws an absence, then loads again', async () => {
    const reported = myClassDate({
      id: 3,
      absence: { id: 9, late: false, noticed_at: '2026-12-21T10:00:00Z' },
      can_withdraw: true,
    });
    const detail = myClassDetail({ sessions: [myClassDate({ id: 2 }), reported] });
    const { fixture, el, api } = await render(detail, [false, true]);
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.reportAbsence).not.toHaveBeenCalled();
    clickButton(el, 'absences.cantAttend');
    await settle(fixture);
    expect(api.reportAbsence).toHaveBeenCalledWith(2);
    clickButton(el, 'absences.withdraw');
    await settle(fixture);
    expect(api.withdrawAbsence).toHaveBeenCalledWith(3);
    expect(api.myClass).toHaveBeenCalledTimes(3);
  });

  it('says when a term starts, and how much of the absence limit is used', async () => {
    const none = { held: 0, danced: 0, attendance: null, minutes: 0 };
    const { part } = await render(
      myClassDetail({
        stats: myClassStats({ ...none, notices: 0, late: 0, left: 1 }),
        sessions: [myClassDate({ date: '2999-01-12' })],
        terms: [{ id: 7, name: 'Autumn', begun: false, ...none }],
        all_time: { since: null, ...none },
        absence_limit: { max: 2, used: { 7: 2 } },
      }),
    );
    // No figures until there are some: the dates come first.
    expect(part('class-stats')).toBeNull();
    expect(textOf(part('starts')!)).toContain('myClasses.starts');
    expect(textOf(part('absence-limit')!)).toContain('absences.limitReachedTerm');
    expect(textOf(part('class-terms')!)).toContain('myClasses.notStarted');
    expect(part('all-time')).toBeNull();
  });

  it('says that nothing counted, not that it has not started, after a pause', async () => {
    const none = { held: 0, danced: 0, attendance: null, minutes: 0 };
    const { part } = await render(
      myClassDetail({
        stats: myClassStats({ ...none, notices: 0, late: 0, left: 1 }),
        sessions: [heldDate({ id: 1, date: '2020-01-07', paused: true }), myClassDate({ id: 2 })],
        terms: [
          { id: 7, name: 'Autumn', begun: true, ...none },
          { id: 8, name: 'Winter', begun: false, ...none },
          { id: 6, name: 'Summer', begun: true, ...none },
        ],
        all_time: { since: null, ...none },
      }),
    );
    expect(part('starts')).toBeNull();
    const rows = [...part('class-terms')!.querySelectorAll('li')].map((li) => textOf(li));
    expect(rows[0]).toContain('myClasses.noneCounted');
    expect(rows[1]).toContain('myClasses.notStarted');
    expect(rows[2]).toContain('myClasses.noneCounted');
  });

  it('offers no partner in a term that is over, but names the one they had', async () => {
    const stats = myClassStats({ left: 0 });
    const { part } = await render(
      myClassDetail({ stats, sessions: [], absence_limit: { max: 2, used: [] as never } }),
    );
    expect(part('partner-card')).toBeNull();
    expect(part('absence-limit')).toBeNull();
    TestBed.resetTestingModule();
    const partner = { couple_id: 1, user_id: 3, name: 'Ana' };
    const had = await render(
      myClassDetail({ stats, sessions: [], enrolment: enrolment({ partner }) }),
    );
    expect(textOf(had.part('partner-card')!)).toContain('partners.with');
  });

  it("says when it isn't one of their classes", async () => {
    const { el } = await render(vi.fn().mockRejectedValue(new HttpErrorResponse({ status: 404 })));
    expect(textOf(el)).toContain('myClasses.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('offers to try again when it could not be loaded', async () => {
    const { el, fixture, api } = await render(vi.fn().mockRejectedValue(new Error('offline')));
    expect(textOf(el)).not.toContain('myClasses.notFound');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.myClass).toHaveBeenCalledTimes(2);
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render(myClassDetail());
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.myClass).toHaveBeenCalledTimes(2);
    expect(api.partnerRequests).toHaveBeenCalledTimes(2);
  });
});
