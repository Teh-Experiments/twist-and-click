import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { mockDialogs, provideTestApp } from '../../../testing/providers';
import { HomeScreenService } from '../../core/home-screen.service';
import { HomeScreenWay } from '../../core/models/home-screen.model';
import { SessionService } from '../../core/session.service';
import { InstallAppService } from './install-app.service';
import { InstallGuideComponent } from './install-guide/install-guide.component';

describe('InstallAppService', () => {
  function on(way: HomeScreenWay | null, yes = true) {
    TestBed.resetTestingModule();
    const homeScreen = { way: signal<HomeScreenWay | null>(way), ask: vi.fn(async () => yes) };
    const dialogs = mockDialogs();
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        dialogs.provider,
        { provide: HomeScreenService, useValue: homeScreen },
      ],
    });
    return { app: TestBed.inject(InstallAppService), homeScreen, open: dialogs.mock.open };
  }
  afterEach(() => localStorage.clear());

  it('lets the browser ask where it can, and stops suggesting it after a no', async () => {
    const yes = on('ask');
    await yes.app.install();
    expect(yes.homeScreen.ask).toHaveBeenCalled();
    expect(yes.open).not.toHaveBeenCalled();
    expect(yes.app.offered()).toBe(true);

    const no = on('ask', false);
    await no.app.install();
    expect(no.app.offered()).toBe(false);
    expect(on('ask').app.offered()).toBe(false);
  });

  it('shows the steps where the browser can’t ask', async () => {
    for (const way of ['apple', 'menu'] as const) {
      const { app, homeScreen, open } = on(way);
      await app.install();
      expect(homeScreen.ask).not.toHaveBeenCalled();
      expect(open).toHaveBeenCalledWith(InstallGuideComponent, { steps: way });
      // They may have followed them: Home doesn't insist, the menus still have it.
      expect(app.offered()).toBe(false);
      expect(app.way()).toBe(way);
      localStorage.clear();
    }
    const computer = on(null);
    await computer.app.install();
    expect(computer.open).not.toHaveBeenCalled();
  });

  it('takes a second tap for the first one', async () => {
    const { app, homeScreen, open } = on('ask');
    const first = app.install();
    // The browser's question is used up while it is on the screen.
    homeScreen.way.set('menu');
    await app.install();
    expect(open).not.toHaveBeenCalled();
    await first;
    await app.install();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('suggests it on the Home of a phone, not in the demo', () => {
    for (const way of ['ask', 'apple', 'menu'] as const) expect(on(way).app.offered()).toBe(true);
    expect(on(null).app.offered()).toBe(false);
    const demo = on('ask').app;
    TestBed.inject(SessionService).demo.set(true);
    expect(demo.offered()).toBe(false);
  });

  it('is quiet for a visit, or for good on this device', () => {
    const { app } = on('ask');
    app.notThisVisit();
    expect(app.offered()).toBe(false);
    const next = on('ask').app;
    expect(next.offered()).toBe(true);
    next.later();
    expect(next.offered()).toBe(false);
    expect(on('ask').app.offered()).toBe(false);
  });
});
