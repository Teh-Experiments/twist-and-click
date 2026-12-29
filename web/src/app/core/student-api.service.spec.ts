import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StudentApiService } from './student-api.service';

type Call = [
  name: string,
  run: (api: StudentApiService) => Promise<unknown>,
  method: string,
  url: string,
];

const CALLS: Call[] = [
  [
    'sessions',
    (a) => a.sessions('2026-12-01', '2026-12-31'),
    'GET',
    'sessions?from=2026-12-01&to=2026-12-31',
  ],
  ['classes', (a) => a.classes(), 'GET', 'classes'],
  ['myClasses', (a) => a.myClasses(), 'GET', 'classes/overview'],
  ['myClass', (a) => a.myClass(10), 'GET', 'classes/10'],
  ['myClass in a term', (a) => a.myClass(10, 7), 'GET', 'classes/10?term_id=7'],
  ['absences', (a) => a.absences(), 'GET', 'absences'],
  ['reportAbsence', (a) => a.reportAbsence(100), 'POST', 'sessions/100/absence'],
  ['reportAbsences', (a) => a.reportAbsences([100, 101]), 'POST', 'absences'],
  ['withdrawAbsence', (a) => a.withdrawAbsence(100), 'DELETE', 'sessions/100/absence'],
  ['spots', (a) => a.spots(), 'GET', 'spots'],
  ['takeSpot', (a) => a.takeSpot(101), 'POST', 'sessions/101/spot'],
  ['releaseMySpot', (a) => a.releaseMySpot(101), 'DELETE', 'sessions/101/spot'],
  ['spotAlerts', (a) => a.spotAlerts(), 'GET', 'spot-alerts'],
  ['setSpotAlert', (a) => a.setSpotAlert(10, true), 'PUT', 'spot-alerts/10'],
  ['setAllSpotAlerts', (a) => a.setAllSpotAlerts(true), 'PUT', 'spot-alerts'],
  ['progress', (a) => a.progress('year'), 'GET', 'progress?period=year'],
  ['levels', (a) => a.levels(), 'GET', 'levels'],
  ['achievements', (a) => a.achievements(), 'GET', 'achievements'],
  ['achievementsSeen', (a) => a.achievementsSeen(), 'POST', 'achievements/seen'],
  [
    'achievementPreferences',
    (a) => a.achievementPreferences({ hidden: true }),
    'PUT',
    'achievements/preferences',
  ],
  ['setGoal', (a) => a.setGoal(1, 20), 'PUT', 'goal'],
  ['partnerRequests', (a) => a.partnerRequests(), 'GET', 'partner-requests'],
  [
    'askPartner',
    (a) => a.askPartner({ dance_class_id: 1, term_id: 2, email: 'a@example.com' }),
    'POST',
    'partner-requests',
  ],
  ['answerPartner', (a) => a.answerPartner(3, true), 'PUT', 'partner-requests/3'],
  ['clearPartnerRequest', (a) => a.clearPartnerRequest(3), 'DELETE', 'partner-requests/3'],
  ['waitlists', (a) => a.waitlists(), 'GET', 'waitlist'],
  [
    'joinWaitlist',
    (a) => a.joinWaitlist({ dance_class_id: 10, role: 'leader' }),
    'POST',
    'waitlist',
  ],
  ['leaveWaitlist', (a) => a.leaveWaitlist(3), 'DELETE', 'waitlist/3'],
  ['challenges', (a) => a.challenges(), 'GET', 'challenges'],
  ['termSummary', (a) => a.termSummary(), 'GET', 'term-summary'],
  ['termSummary of a term', (a) => a.termSummary(4), 'GET', 'term-summary?term_id=4'],
  ['calendarLink', (a) => a.calendarLink(), 'GET', 'calendar-link'],
  ['resetCalendarLink', (a) => a.resetCalendarLink(), 'POST', 'calendar-link/reset'],
];

describe('StudentApiService', () => {
  let api: StudentApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(StudentApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each(CALLS)('%s', async (_name, run, method, url) => {
    const result = run(api);
    const req = http.expectOne(`api/student/${url}`);
    expect(req.request.method).toBe(method);
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
  });
});
