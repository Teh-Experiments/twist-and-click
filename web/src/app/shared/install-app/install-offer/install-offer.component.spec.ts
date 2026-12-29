import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp, settle, textOf } from '../../../../testing/providers';
import { HomeScreenWay } from '../../../core/models/home-screen.model';
import { InstallAppService } from '../install-app.service';
import { InstallOfferComponent } from './install-offer.component';

describe('InstallOfferComponent', () => {
  function render(way: HomeScreenWay) {
    const app = { way: signal(way), install: vi.fn(async () => undefined), later: vi.fn() };
    TestBed.configureTestingModule({
      imports: [InstallOfferComponent],
      providers: [provideTestApp(), { provide: InstallAppService, useValue: app }],
    });
    const fixture = TestBed.createComponent(InstallOfferComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, app };
  }

  it('installs the app, or leaves it for later', async () => {
    const { fixture, el, app } = render('ask');
    clickButton(el, 'installApp.action');
    await settle(fixture);
    expect(app.install).toHaveBeenCalled();
    clickButton(el, 'push.offer.later');
    expect(app.later).toHaveBeenCalled();
  });

  it('promises an iPhone only to show how', () => {
    const { el } = render('apple');
    expect(textOf(el)).toContain('push.seeHow');
    expect(textOf(el)).not.toContain('installApp.action');
  });
});
