import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../../../testing/providers';
import { recap, recapsList } from '../../../../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../../../../core/recaps-api.service';
import { RecapVideosComponent } from './recap-videos.component';

describe('RecapVideosComponent', () => {
  const MB = 1024 * 1024;
  const full = recapsList({
    data: [
      recap({ id: 1, size: 20 * MB }),
      recap({ id: 2, size: 90 * MB, file_missing: true, cancelled: true }),
    ],
    space: { used: 4900 * MB, limit: 5120 * MB },
  });

  async function render(methods: Record<string, unknown> = {}, ...answers: unknown[]) {
    const api = mockService(RecapsApiService, { list: full, remove: UNUSED, ...methods });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [RecapVideosComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(RecapVideosComponent);
    fixture.componentRef.setInput('space', 5120);
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('asks again once the space to share out changes', async () => {
    const { fixture, api } = await render();
    fixture.componentRef.setInput('space', 10_240);
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('lists the videos from the largest down, with the space they take', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('[data-testid="recap-videos"] li')].map((li) =>
      textOf(li as HTMLElement),
    );
    expect(rows[0]).toContain('90 MB');
    expect(rows[0]).toContain('recaps.fileMissingShort');
    expect(rows[0]).toContain('calendar.cancelled');
    expect(rows[1]).not.toContain('calendar.cancelled');
    expect(rows[1]).toContain('20 MB');
    expect(el.querySelector('app-meter .bg-warning')).not.toBeNull();
  });

  it('deletes one after asking', async () => {
    const { fixture, el, api, notify } = await render({}, false, true, true);
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(2);
    api.remove.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('says when there are no videos, and when they cannot be loaded', async () => {
    const { el } = await render({
      list: recapsList({ data: [], space: { used: 0, limit: 5120 * MB } }),
    });
    expect(textOf(el)).toContain('settings.recaps.noVideos');
    TestBed.resetTestingModule();
    const failed = await render({
      list: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });
});
