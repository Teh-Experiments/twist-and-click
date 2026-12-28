import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockNotify,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { noticeChoice, pushDevice, pushStatus } from '../../../../testing/push.fixtures';
import { PushHere, PushStatus } from '../../../core/models/push.model';
import { PushService } from '../../../core/push.service';
import { SessionService } from '../../../core/session.service';
import { NotificationsCardComponent } from './notifications-card.component';

describe('NotificationsCardComponent', () => {
  async function render(answer: PushStatus) {
    const status = signal<PushStatus | null>(null);
    const push = {
      status,
      device: signal(5),
      here: signal<PushHere>('on'),
      refresh: vi.fn(async () => status.set(answer)),
      test: vi.fn().mockResolvedValue(2),
      remove: vi.fn().mockResolvedValue(undefined),
    };
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [NotificationsCardComponent],
      providers: [provideTestApp(), notify.provider, { provide: PushService, useValue: push }],
    });
    const fixture = TestBed.createComponent(NotificationsCardComponent);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, push, notify: notify.mock };
  }
  const devices = [pushDevice(), pushDevice({ id: 6, name: 'Safari · iPhone', added_at: null })];

  it('lists the devices, marks this one, and takes one off', async () => {
    const { fixture, el, push, notify } = await render(pushStatus({ devices }));
    await settle(fixture);
    const rows = [...el.querySelectorAll<HTMLElement>('li')];
    expect(rows.map((r) => textOf(r).includes('push.thisOne'))).toEqual([true, false]);
    expect(textOf(rows[0])).toContain('push.since');
    expect(textOf(rows[1])).toContain('Safari · iPhone');
    expect(textOf(rows[1])).not.toContain('push.since');
    clickButton(rows[1], 'push.remove');
    await settle(fixture);
    expect(push.remove).toHaveBeenCalledWith(6);
    expect(notify.success).toHaveBeenCalledWith('push.removed');
    expect(textOf(el)).toContain('push.groups.spots');
  });

  it('sends a test, and says when it reached nobody', async () => {
    const { fixture, el, push, notify } = await render(pushStatus({ devices }));
    await settle(fixture);
    clickButton(el, 'push.test');
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledWith('push.testSent');
    push.test.mockResolvedValue(0);
    clickButton(el, 'push.test');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledWith(null, 'push.testFailed');
  });

  it('has no list or test before any device, and nothing when there is nothing to choose', async () => {
    const first = await render(pushStatus());
    await settle(first.fixture);
    expect(textOf(first.el)).toContain('push.title');
    expect(textOf(first.el)).not.toContain('push.devices');
    TestBed.resetTestingModule();
    const off = await render(pushStatus({ enabled: false, key: null }));
    await settle(off.fixture);
    expect(textOf(off.el).trim()).toBe('');
  });

  it('offers each kind of news the person gets, and what they can do without when the school has them off', async () => {
    const choices = [
      noticeChoice('classes', { email: true }),
      noticeChoice('partner', { can_be_off: true }),
    ];
    const { fixture, el, push } = await render(pushStatus({ choices }));
    await settle(fixture);
    expect(el.querySelectorAll('app-notice-ways')).toHaveLength(2);
    expect(textOf(el)).toContain('push.groups.classesHint');
    expect(textOf(el)).toContain('push.groups.partnerHint');
    expect(textOf(el)).toContain('push.nowhere');

    push.status.set(pushStatus({ enabled: false, key: null, choices, devices }));
    TestBed.inject(SessionService).school.set({ name: 'S', partner_requests: false } as never);
    await settle(fixture);
    expect(el.querySelectorAll('app-notice-ways')).toHaveLength(1);
    expect(textOf(el)).toContain('push.groups.partnerBySchoolHint');
    expect(textOf(el)).toContain('push.helpEmails');
    TestBed.inject(SessionService).school.set({ name: 'S', bulletin_board: true } as never);
    await settle(fixture);
    expect(textOf(el)).toContain('push.groups.partnerBoardHint');
    expect(el.querySelector('app-push-here')).toBeNull();
    // None of them would get a test.
    expect(textOf(el)).not.toContain('push.test');
  });

  it('tries again when it could not be loaded', async () => {
    const { fixture, el, push } = await render(pushStatus());
    push.refresh.mockRejectedValueOnce(new Error('x'));
    await settle(fixture);
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('push.groups.spots');
  });
});
