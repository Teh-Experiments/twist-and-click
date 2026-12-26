import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../../testing/providers';
import { TwoFactorOffService } from './two-factor-off.service';

describe('TwoFactorOffService', () => {
  it('turns it off for one person', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const off = TestBed.inject(TwoFactorOffService).turnOff(20);
    TestBed.inject(HttpTestingController)
      .expectOne({ method: 'DELETE', url: 'api/manager/users/20/two-factor' })
      .flush(null);
    await expect(off).resolves.toBeNull();
  });
});
