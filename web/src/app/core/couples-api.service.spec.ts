import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { CouplesApiService } from './couples-api.service';

describe('CouplesApiService', () => {
  it('links partners and settles their requests', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(CouplesApiService);
    const http = TestBed.inject(HttpTestingController);
    const call = async (promise: Promise<unknown>, method: string, url: string, body?: unknown) => {
      const req = http.expectOne(url);
      expect(req.request.method).toBe(method);
      if (body !== undefined) expect(req.request.body).toEqual(body);
      req.flush({});
      await promise;
    };
    const couple = { dance_class_id: 10, term_id: 7, user_id: 20, partner_id: 21 };
    await call(api.link(couple), 'POST', 'api/manager/couples', couple);
    await call(api.unlink(5), 'DELETE', 'api/manager/couples/5');
    await call(api.swapRoles(5), 'POST', 'api/manager/couples/5/swap-roles');
    await call(api.requests(), 'GET', 'api/manager/partner-requests');
    await call(api.approve(3, 'both'), 'POST', 'api/manager/partner-requests/3/approve', {
      role: 'both',
    });
    await call(api.reject(3), 'DELETE', 'api/manager/partner-requests/3');
    http.verify();
  });
});
