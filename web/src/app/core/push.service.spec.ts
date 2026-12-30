import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { studentUser } from '../../testing/fixtures';
import { later, mockService, provideTestApp } from '../../testing/providers';
import { noticeChoice, pushDevice, pushStatus } from '../../testing/push.fixtures';
import { PushStatus, PushSupport } from './models/push.model';
import { PushApiService } from './push-api.service';
import { PushBrowserService } from './push-browser.service';
import { PushService } from './push.service';
import { BulletinBoardService } from './bulletin-board.service';
import { installKey } from './install-key.utils';
import { NoticesService } from './notices.service';
import { SchoolClockService } from './school-clock.service';
import { SessionService } from './session.service';

const address = (endpoint: string) => ({ endpoint, public_key: 'p', auth_token: 'a' });

describe('PushService', () => {
  let support: PushSupport;
  let permission: NotificationPermission;
  let now: { address: ReturnType<typeof address>; key: string } | null;
  let heard: { open: (page: string) => void; told: () => void };

  function setup(status: PushStatus = pushStatus(), user = { ...studentUser, id: 1 }) {
    const api = mockService(PushApiService, {
      status: vi.fn(async () => status),
      addDevice: vi.fn(async () => ({ data: pushDevice({ id: 5 }) })),
      removeDevice: {},
      choose: { choices: [noticeChoice('spots', { email: true })] },
      test: { sent: 1 },
    });
    const browser = {
      support: () => support,
      permission: () => permission,
      ask: vi.fn(async () => (permission = 'granted')),
      current: vi.fn(async () => now),
      subscribe: vi.fn(async (key: string) => {
        now = { address: address('https://push/new'), key };
        return now.address;
      }),
      unsubscribe: vi.fn(async () => {
        now = null;
      }),
      listen: (on: typeof heard) => (heard = on),
    };
    TestBed.configureTestingModule({
      providers: [
        provideTestApp(),
        api.provider,
        { provide: PushBrowserService, useValue: browser },
      ],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(user);
    return { push: TestBed.inject(PushService), api: api.mock, browser, session };
  }
  const keep = (user: number, device: number, endpoint = 'https://push/now') =>
    localStorage.setItem(installKey('push-device'), JSON.stringify({ user, device, endpoint }));

  beforeEach(() => {
    localStorage.clear();
    support = 'ready';
    permission = 'granted';
    now = { address: address('https://push/now'), key: 'BKey' };
  });

  it('turns them on after the person says yes, and off again', async () => {
    permission = 'default';
    now = null;
    const { push, api, browser } = setup();
    await push.refresh();
    expect(push.here()).toBe('off');

    expect(await push.turnOn()).toBe('granted');
    expect(browser.subscribe).toHaveBeenCalledWith('BKey');
    expect(api.addDevice).toHaveBeenCalledWith(address('https://push/new'));
    expect([push.here(), push.device(), push.status()?.devices.length]).toEqual(['on', 5, 1]);

    await push.turnOff();
    expect(api.removeDevice).toHaveBeenCalledWith(5);
    expect([push.here(), push.status()?.devices, now]).toEqual(['off', [], null]);
    // Nothing left to turn off.
    await push.turnOff();
    expect(api.removeDevice).toHaveBeenCalledTimes(1);
  });

  it('says when the browser blocks them or needs the app on the home screen', async () => {
    permission = 'default';
    const { push, browser } = setup();
    browser.ask.mockImplementation(async () => (permission = 'denied'));
    expect(await push.turnOn()).toBe('denied');
    expect(push.here()).toBe('blocked');
    expect(browser.subscribe).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    support = 'install';
    const phone = setup();
    await phone.push.refresh();
    expect(phone.push.here()).toBe('install');
    await phone.push.leave();
    expect(phone.browser.unsubscribe).not.toHaveBeenCalled();
  });

  it('says when logging out took them off, until they are on again or the person wants them off', async () => {
    now = null;
    const { push, session } = setup();
    await push.refresh();
    // Never on here: nothing is missing.
    expect(push.lapsed()).toBe(false);
    await push.turnOn();
    expect(push.lapsed()).toBe(false);

    const user = session.user()!;
    const again = async (id = 1) => {
      await push.leave();
      session.user.set({ ...user, id });
      await push.refresh();
    };
    await again();
    expect([push.here(), push.lapsed()]).toEqual(['off', true]);
    // Someone else on the same browser never had them.
    await again(2);
    expect(push.lapsed()).toBe(false);
    await again();
    expect(push.lapsed()).toBe(true);
    await push.turnOn();
    expect(push.lapsed()).toBe(false);

    await again();
    // Off in My profile, or "Leave them off".
    await push.turnOn();
    await push.turnOff();
    expect(push.lapsed()).toBe(false);
    await push.turnOn();
    await again();
    push.leaveOff();
    expect(push.lapsed()).toBe(false);
    await again();
    expect(push.lapsed()).toBe(false);
  });

  it('lets the address go when the school could not write it down', async () => {
    const { push, api } = setup();
    await push.refresh();
    api.addDevice.mockRejectedValue(new Error('offline'));
    await expect(push.turnOn()).rejects.toThrow('offline');
    expect([push.here(), now]).toEqual(['off', null]);
  });

  describe('on each visit', () => {
    const mine = pushStatus({ devices: [pushDevice({ id: 4 })] });

    it('finds everything as it was', async () => {
      keep(1, 4);
      const { push, api, browser } = setup(mine);
      // The page and the start of the app ask at once.
      await Promise.all([push.refresh(), push.refresh()]);
      expect(push.here()).toBe('on');
      expect(api.status).toHaveBeenCalledTimes(1);
      expect(browser.subscribe).not.toHaveBeenCalled();
      expect(browser.unsubscribe).not.toHaveBeenCalled();
    });

    it.each([
      ['the browser changed its address', () => (now!.address = address('https://push/moved'))],
      ['the browser lost it', () => (now = null)],
      ['the school has a new key', () => (now!.key = 'BOld')],
    ])('turns them on again when %s', async (_why, change) => {
      keep(1, 4);
      change();
      const { push, api } = setup(mine);
      await push.refresh();
      expect(api.addDevice).toHaveBeenCalledWith(address('https://push/new'));
      expect(api.removeDevice).toHaveBeenCalledWith(4);
      expect([push.here(), push.device()]).toEqual(['on', 5]);
      expect(push.status()?.devices.map((d) => d.id)).toEqual([5]);
    });

    it('gives the new address when the old one stopped working while the app was closed', async () => {
      keep(1, 4);
      const { push, api } = setup(pushStatus({ gone: [4] }));
      await push.refresh();
      expect(api.addDevice).toHaveBeenCalledWith(address('https://push/new'));
      expect([push.here(), push.device(), push.lapsed()]).toEqual(['on', 5, false]);
      expect(api.removeDevice).toHaveBeenCalledWith(4);
    });

    it.each([
      ['they are of someone else who used this browser', () => keep(2, 4), mine],
      ['this device was taken off from another one', () => keep(1, 9), mine],
      [
        'nobody remembers whose they are',
        () => localStorage.setItem(installKey('push-device'), '{'),
        mine,
      ],
    ])('turns them off when %s', async (_why, before, status) => {
      before();
      const { push, browser, api } = setup(status);
      await push.refresh();
      expect(browser.unsubscribe).toHaveBeenCalled();
      expect(api.addDevice).not.toHaveBeenCalled();
      expect(push.here()).toBe('off');
      expect(localStorage.getItem(installKey('push-device'))).toBeNull();
    });

    it('takes this device off when the permission is gone, so the news goes by email', async () => {
      keep(1, 4);
      permission = 'denied';
      const { push, api } = setup(mine);
      await push.refresh();
      expect(api.removeDevice).toHaveBeenCalledWith(4);
      expect(push.here()).toBe('blocked');
    });

    it('leaves them as they are while the school has them off', async () => {
      keep(1, 4);
      const { push, api, browser } = setup({ ...mine, enabled: false, key: null });
      await push.refresh();
      expect(api.addDevice).not.toHaveBeenCalled();
      expect(browser.unsubscribe).not.toHaveBeenCalled();
    });

    it('drops an answer that comes after someone else logged in', async () => {
      const answer = later<PushStatus>();
      const { push, api, session } = setup(mine);
      api.status.mockReturnValueOnce(answer.promise);
      const asked = push.refresh();
      session.user.set({ ...studentUser, id: 2 });
      answer.resolve(mine);
      await asked;
      expect(push.status()).toBeNull();
    });
  });

  it('asks when the app starts only if they had been turned on, and opens what is tapped', async () => {
    permission = 'default';
    const off = setup();
    TestBed.runInInjectionContext(() => off.push.start());
    TestBed.tick();
    expect(off.api.status).not.toHaveBeenCalled();
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const clock = TestBed.inject(SchoolClockService);
    const visits = clock.visits();
    heard.open('/student/spots');
    // The page may be open already: it loads again.
    expect(clock.visits()).toBe(visits + 1);
    expect(go).toHaveBeenCalledWith('/student/spots');
    const bell = vi.spyOn(TestBed.inject(NoticesService), 'refreshQuietly').mockResolvedValue();
    const board = vi
      .spyOn(TestBed.inject(BulletinBoardService), 'refreshQuietly')
      .mockResolvedValue();
    heard.told();
    expect(bell).toHaveBeenCalled();
    expect(board).toHaveBeenCalled();

    TestBed.resetTestingModule();
    permission = 'granted';
    const on = setup();
    on.api.status.mockRejectedValue(new Error('offline'));
    TestBed.runInInjectionContext(() => on.push.start());
    TestBed.tick();
    expect(on.api.status).toHaveBeenCalledTimes(1);
  });

  it('keeps this browser on after a new password, which forgets every device', async () => {
    keep(1, 4);
    const { push, api } = setup(
      pushStatus({ devices: [pushDevice({ id: 4 }), pushDevice({ id: 6 })] }),
    );
    // Not on here yet: nothing to do.
    await push.renew();
    expect(api.addDevice).not.toHaveBeenCalled();
    await push.refresh();
    await push.renew();
    expect(push.status()?.devices.map((d) => d.id)).toEqual([5]);
    expect(push.here()).toBe('on');
  });

  it('knows what logging out takes off before the school has answered, and nothing of someone else', () => {
    keep(1, 4);
    const { push, session } = setup();
    expect([push.device(), push.leaving()]).toEqual([null, 4]);
    session.user.set({ ...studentUser, id: 2 });
    expect(push.leaving()).toBeNull();
  });

  it('leaves nothing for the next person after logging out', async () => {
    keep(1, 4);
    const { push, session } = setup(pushStatus({ devices: [pushDevice({ id: 4 })] }));
    await push.refresh();
    session.user.set(null);
    await push.leave();
    expect([now, localStorage.getItem(installKey('push-device')), push.device()]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('leaves alone what another school in a folder of the same website keeps', async () => {
    const base = document.createElement('base');
    document.head.append(base);
    try {
      base.href = '/swing/';
      keep(7, 4);
      // At the other school they are someone else, who never turned them on.
      base.href = '/tango/';
      now = null;
      const { push } = setup(pushStatus(), { ...studentUser, id: 3 });
      await push.refresh();
      expect(push.here()).toBe('off');
      base.href = '/swing/';
      expect(localStorage.getItem(installKey('push-device'))).toContain('"device":4');
    } finally {
      base.remove();
    }
  });

  it('takes another device off, sends a test and saves how they want the news', async () => {
    keep(1, 4);
    const { push, api, browser } = setup(
      pushStatus({ devices: [pushDevice({ id: 4 }), pushDevice({ id: 6 })] }),
    );
    await push.refresh();
    await push.remove(6);
    expect(api.removeDevice).toHaveBeenCalledWith(6);
    expect(browser.unsubscribe).not.toHaveBeenCalled();
    expect(push.here()).toBe('on');

    expect(await push.test()).toBe(1);
    expect(api.status).toHaveBeenCalledTimes(2);

    await push.choose('spots', { push: true, email: true });
    expect(push.status()?.choices).toEqual([noticeChoice('spots', { email: true })]);
  });

  it('works without storage, for this visit', async () => {
    const { push } = setup();
    await push.refresh();
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('no storage');
    });
    const remove = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('no storage');
    });
    await push.turnOn();
    expect(push.here()).toBe('on');
    await push.turnOff();
    expect(push.here()).toBe('off');
    set.mockRestore();
    remove.mockRestore();
  });
});
