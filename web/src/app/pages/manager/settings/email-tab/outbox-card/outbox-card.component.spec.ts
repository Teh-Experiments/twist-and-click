import { TestBed } from '@angular/core/testing';
import { SystemApiService } from '../../../../../core/system-api.service';
import { outboxList } from '../../../../../../testing/fixtures';
import {
  clickButton,
  findButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { OutboxCardComponent } from './outbox-card.component';

describe('OutboxCardComponent', () => {
  async function render(methods: Record<string, unknown> = {}) {
    const api = mockService(SystemApiService, {
      outbox: outboxList(),
      retryOutbox: { retried: 1 },
      ...methods,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [OutboxCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(OutboxCardComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('lists the latest emails with their status and the server answer', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('Clase cancelada');
    expect(text).toContain('Ana Gil · ana@example.com');
    expect(text).toContain('Authentication failed');
    // No subject: named by its kind; no person: said so.
    expect(text).toContain('settings.outbox.kind.invitation');
    expect(text).toContain('settings.outbox.nobody');
    expect(text).toContain('settings.outbox.state.failed');
    expect(findButton(el, 'settings.outbox.status.sent').textContent).toContain('3');
  });

  it('filters by status', async () => {
    const { fixture, el, api } = await render();
    clickButton(el, 'settings.outbox.status.failed');
    await settle(fixture);
    expect(api.outbox).toHaveBeenLastCalledWith('failed');
    expect(findButton(el, 'settings.outbox.status.failed').getAttribute('aria-pressed')).toBe(
      'true',
    );
    clickButton(el, 'settings.outbox.status.all');
    await settle(fixture);
    expect(api.outbox).toHaveBeenLastCalledWith(undefined);
  });

  it('tries the failed emails again', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'settings.outbox.retry');
    await settle(fixture);
    expect(api.retryOutbox).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('settings.outbox.retried.one', { n: 1 });
    expect(api.outbox).toHaveBeenCalledTimes(2);
  });

  it('says that it is paused, and tries again at once when asked', async () => {
    const { fixture, el, api, notify } = await render({
      outbox: outboxList({ daily_limit: 400, paused_until: '2026-12-20T11:00:00Z' }),
      retryOutbox: { retried: 0 },
    });
    expect(textOf(el)).toContain('settings.outbox.helpDay');
    expect(textOf(el)).toContain('settings.outbox.paused');
    clickButton(el, 'settings.outbox.tryNow');
    await settle(fixture);
    expect(api.retryOutbox).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('settings.outbox.trying');
  });

  it('hides retry when nothing failed and says when the list is empty', async () => {
    const { el } = await render({
      outbox: outboxList({
        counts: { waiting: 0, failed: 0, expired: 0, sent_today: 0 },
        messages: [],
      }),
    });
    expect(textOf(el)).not.toContain('settings.outbox.retry');
    expect(textOf(el)).toContain('settings.outbox.empty');
  });

  it('offers to try again when it could not be loaded', async () => {
    const { fixture, el } = await render({
      outbox: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(outboxList()),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('settings.outbox.status.all');
  });

  it('reports a failed retry', async () => {
    const { fixture, el, notify } = await render({
      retryOutbox: vi.fn().mockRejectedValue(new Error('x')),
    });
    clickButton(el, 'settings.outbox.retry');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });
});
