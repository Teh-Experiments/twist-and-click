import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { skin, skinList } from '../../testing/skins.fixtures';
import { SkinsApiService } from './skins-api.service';

describe('SkinsApiService', () => {
  let api: SkinsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(SkinsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the skins', async () => {
    const result = api.list();
    http.expectOne({ method: 'GET', url: 'api/manager/skins' }).flush(skinList());
    expect((await result).data).toHaveLength(2);
  });

  it('sends a ZIP as a file', async () => {
    const zip = new File(['x'], 'neon.zip');
    const result = api.import(zip);
    const req = http.expectOne({ method: 'POST', url: 'api/manager/skins' });
    expect((req.request.body as FormData).get('file')).toBeInstanceOf(File);
    req.flush({ data: skin() });
    expect((await result).id).toBe('neon');
  });

  it('removes one', async () => {
    const result = api.remove('neon');
    http.expectOne({ method: 'DELETE', url: 'api/manager/skins/neon' }).flush(null);
    await result;
  });
});
