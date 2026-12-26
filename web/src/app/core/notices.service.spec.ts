import { TestBed } from '@angular/core/testing';
import { studentUser } from '../../testing/fixtures';
import { notice } from '../../testing/push.fixtures';
import { later, mockService, provideTestApp } from '../../testing/providers';
import { NoticesList } from './models/notice.model';
import { NoticesApiService } from './notices-api.service';
import { NoticesService } from './notices.service';
import { SessionService } from './session.service';

describe('NoticesService', () => {
  function setup(list: NoticesList) {
    const api = mockService(NoticesApiService, {
      list,
      seen: { seen_at: '2026-12-25T12:00:00Z' },
    });
    TestBed.configureTestingModule({ providers: [provideTestApp(), api.provider] });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    return { store: TestBed.inject(NoticesService), api: api.mock, session };
  }
  const two = [
    notice({ id: 2, at: '2026-12-25T10:00:00Z' }),
    notice({ id: 1, at: '2026-12-20T10:00:00Z' }),
  ];

  it('knows which ones came since the list was last opened', async () => {
    const { store } = setup({ data: two, seen_at: '2026-12-24T10:00:00Z' });
    await store.refresh();
    expect(store.loaded()).toBe(true);
    expect(store.fresh().map((n) => n.id)).toEqual([2]);
    await store.markSeen();
    expect(store.fresh()).toEqual([]);
  });

  it('counts them all as new for someone who never opened it, and stays quiet when it fails', async () => {
    const { store, api } = setup({ data: two, seen_at: null });
    await store.refreshQuietly();
    expect(store.fresh()).toHaveLength(2);
    api.list.mockRejectedValueOnce(new Error('offline'));
    api.seen.mockRejectedValueOnce(new Error('offline'));
    await store.refreshQuietly();
    await store.markSeen();
    expect(store.fresh()).toHaveLength(2);
  });

  it("never shows one person's to the next one", async () => {
    const { store, api, session } = setup({ data: two, seen_at: null });
    const list = later<NoticesList>();
    const seen = later<{ seen_at: string }>();
    api.list.mockReturnValueOnce(list.promise);
    api.seen.mockReturnValueOnce(seen.promise);
    const asked = [store.refresh(), store.markSeen()];
    session.user.set({ ...studentUser, id: 99 });
    list.resolve({ data: two, seen_at: null });
    seen.resolve({ seen_at: 'x' });
    await Promise.all(asked);
    expect(store.notices()).toEqual([]);
  });
});
