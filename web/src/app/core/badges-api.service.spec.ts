import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { BadgesApiService } from './badges-api.service';

type Call = [
  name: string,
  run: (api: BadgesApiService) => Promise<unknown>,
  method: string,
  url: string,
];

const BADGE = { name: 'Crew', description: null, icon: 'star', tone: 'sky' as const };
const CALLS: Call[] = [
  ['ofStudent', (a) => a.ofStudent(5), 'GET', 'students/5/achievements'],
  ['list', (a) => a.list(), 'GET', 'badges'],
  ['awards', (a) => a.awards(2), 'GET', 'badges/2/awards'],
  ['create', (a) => a.create(BADGE), 'POST', 'badges'],
  ['update', (a) => a.update(2, BADGE), 'PUT', 'badges/2'],
  ['remove', (a) => a.remove(2), 'DELETE', 'badges/2'],
  ['award', (a) => a.award(2, { class_id: 10 }), 'POST', 'badges/2/awards'],
  ['removeAward', (a) => a.removeAward(7), 'DELETE', 'badge-awards/7'],
];

describe('BadgesApiService', () => {
  let api: BadgesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(BadgesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each(CALLS)('%s', async (_name, run, method, url) => {
    const result = run(api);
    const req = http.expectOne(`api/manager/${url}`);
    expect(req.request.method).toBe(method);
    req.flush({ ok: true });
    expect(await result).toEqual({ ok: true });
  });
});
