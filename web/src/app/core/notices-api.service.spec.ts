import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { NoticesApiService } from './notices-api.service';

describe('NoticesApiService', () => {
  it('reads the list and says that it was seen', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const http = TestBed.inject(HttpTestingController);
    const api = TestBed.inject(NoticesApiService);

    const list = api.list();
    http.expectOne({ method: 'GET', url: 'api/notices' }).flush({ data: [], seen_at: null });
    expect(await list).toEqual({ data: [], seen_at: null });

    const seen = api.seen();
    http.expectOne({ method: 'POST', url: 'api/notices/seen' }).flush({ seen_at: 'now' });
    expect(await seen).toEqual({ seen_at: 'now' });
    http.verify();
  });
});
