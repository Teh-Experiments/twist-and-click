import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { studentUser } from '../../../../testing/fixtures';
import { clickButton, provideTestApp, settle, textOf } from '../../../../testing/providers';
import { pushDevice, pushStatus } from '../../../../testing/push.fixtures';
import { PushHere, PushStatus } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { HomeScreenService } from '../../../core/home-screen.service';
import { HomeScreenWay } from '../../../core/models/home-screen.model';
import { SessionService } from '../../../core/session.service';
import { PushOfferComponent } from './push-offer.component';

describe('PushOfferComponent', () => {
  async function render(
    state: PushHere,
    answer: PushStatus | null = pushStatus(),
    phone = false,
    way: HomeScreenWay | null = null,
  ) {
    TestBed.resetTestingModule();
    vi.stubGlobal('matchMedia', () => ({ matches: phone }));
    const status = signal<PushStatus | null>(null);
    const here = signal(state);
    const known = signal(false);
    const lapsed = signal(false);
    const refresh = vi.fn(async () => {
      if (!answer) throw new Error('offline');
      status.set(answer);
      known.set(true);
    });
    TestBed.configureTestingModule({
      imports: [PushOfferComponent],
      providers: [
        provideTestApp(),
        {
          provide: PushService,
          useValue: { status, here, known, lapsed, refresh, turnOn: vi.fn() },
        },
        { provide: HomeScreenService, useValue: { way: signal(way), ask: vi.fn() } },
      ],
    });
    TestBed.inject(SessionService).user.set(studentUser);
    const fixture = TestBed.createComponent(PushOfferComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      here,
      known,
      lapsed,
      refresh,
      offered: () => textOf(el).includes('push.offer.title'),
      install: () => textOf(el).includes('installApp.offer.title'),
    };
  }
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('offers them once, until they are on', async () => {
    const { fixture, el, here, offered } = await render('off');
    expect(textOf(el)).toContain('push.offer.student');
    expect(textOf(el)).toContain('push.turnOn');
    // The card says the rest.
    expect(textOf(el)).not.toContain('push.here.off');
    here.set('on');
    await settle(fixture);
    expect(offered()).toBe(false);
  });

  it('is not back on this device after a "not now"', async () => {
    const { fixture, el, offered } = await render('install');
    expect(textOf(el)).toContain('push.seeHow');
    clickButton(el, 'push.offer.later');
    await settle(fixture);
    expect(offered()).toBe(false);
    const again = await render('install');
    expect(again.offered()).toBe(false);
    expect(again.refresh).not.toHaveBeenCalled();
  });

  it('asks on a phone even with them on elsewhere, and on a computer not', async () => {
    const elsewhere = pushStatus({ devices: [pushDevice()] });
    expect((await render('off', elsewhere)).offered()).toBe(false);
    expect((await render('off', elsewhere, true)).offered()).toBe(true);
  });

  it('waits to know, and leaves it to the top bar when they had them on here', async () => {
    const { fixture, known, lapsed, offered } = await render('off');
    known.set(false);
    await settle(fixture);
    expect(offered()).toBe(false);
    known.set(true);
    lapsed.set(true);
    await settle(fixture);
    expect(offered()).toBe(false);
  });

  it('suggests installing the app on a phone, when there is nothing to say about them', async () => {
    const off = pushStatus({ enabled: false });
    expect((await render('off', off, true, 'ask')).install()).toBe(true);
    // An iPhone, where the school sends no notifications.
    expect((await render('install', off, true, 'apple')).install()).toBe(true);
    expect((await render('blocked', pushStatus(), true, 'ask')).install()).toBe(true);
    expect((await render('blocked')).install()).toBe(false);
    // Without an answer it can't tell.
    expect((await render('off', null, true, 'ask')).install()).toBe(false);
  });

  it('makes one suggestion at a time', async () => {
    const { fixture, el, here, offered, install } = await render('off', pushStatus(), true, 'ask');
    expect([offered(), install()]).toEqual([true, false]);
    here.set('on');
    await settle(fixture);
    expect([offered(), install()]).toEqual([false, false]);
    here.set('off');
    await settle(fixture);
    clickButton(el, 'push.offer.later');
    await settle(fixture);
    expect([offered(), install()]).toEqual([false, false]);
    // The next visit has room for the other one.
    expect((await render('off', pushStatus(), true, 'ask')).install()).toBe(true);
    // On an iPhone it would be the same suggestion.
    expect((await render('install', pushStatus(), true, 'apple')).install()).toBe(false);
  });

  it('says nothing where they cannot be on', async () => {
    expect((await render('blocked')).offered()).toBe(false);
    expect((await render('none')).refresh).not.toHaveBeenCalled();
    expect((await render('off', pushStatus({ enabled: false }))).offered()).toBe(false);
    expect((await render('off', null)).offered()).toBe(false);
  });
});
