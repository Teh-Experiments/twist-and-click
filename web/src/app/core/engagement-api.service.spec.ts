import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideTestApp } from '../../testing/providers';
import { EngagementApiService } from './engagement-api.service';

type Call = [run: (api: EngagementApiService) => Promise<unknown>, method: string, url: string];

const pause = { starts_on: '2027-01-10', ends_on: null, reason: 'Injury' };
const challenge = {
  title: 'January',
  target: 100,
  starts_on: '2027-01-01',
  ends_on: '2027-01-31',
  dance_class_id: null,
};

const CALLS: Call[] = [
  [(a) => a.drifting(), 'GET', 'students/drifting'],
  [(a) => a.reachedOut(4, true), 'PUT', 'students/4/reached-out'],
  [(a) => a.remindToRenew(3, [4, 5], null), 'POST', 'students/reminders'],
  [(a) => a.addPause(4, pause), 'POST', 'students/4/pauses'],
  [(a) => a.updatePause(7, pause), 'PUT', 'pauses/7'],
  [(a) => a.removePause(7), 'DELETE', 'pauses/7'],
  [(a) => a.challenges(), 'GET', 'challenges'],
  [(a) => a.createChallenge(challenge), 'POST', 'challenges'],
  [(a) => a.updateChallenge(2, challenge), 'PUT', 'challenges/2'],
  [(a) => a.removeChallenge(2), 'DELETE', 'challenges/2'],
];

describe('EngagementApiService', () => {
  it.each(CALLS)('calls %s', async (run, method, url) => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(EngagementApiService);
    const http = TestBed.inject(HttpTestingController);

    const done = run(api);
    const req = http.expectOne(`api/manager/${url}`);
    expect(req.request.method).toBe(method);
    req.flush({});
    await done;
    http.verify();
  });
});
