import { TestBed } from '@angular/core/testing';
import { mockService, provideTestApp, later } from '../../testing/providers';
import { studentUser } from '../../testing/fixtures';
import { notes, recap, recapsList } from '../../testing/recaps.fixtures';
import { RecapsApiService } from './recaps-api.service';
import { RecapsService } from './recaps.service';
import { SessionService } from './session.service';

describe('RecapsService', () => {
  function setup(methods: Record<string, unknown> = {}, recaps = true) {
    const api = mockService(RecapsApiService, {
      list: recapsList({
        data: [
          recap(),
          recap({ id: 6, session_id: 101, published_at: '2026-12-20T10:00:00Z' }),
          recap({ id: 7, session_id: 102, published_at: null }),
        ],
        seen_at: '2026-12-18T10:00:00+00:00',
      }),
      seen: { seen_at: '2026-12-22T10:00:00+00:00' },
      ...methods,
    });
    TestBed.configureTestingModule({ providers: [provideTestApp(), api.provider] });
    TestBed.inject(SessionService).school.set({
      name: 'Swing Lab',
      timezone: 'UTC',
      locale: 'es',
      recaps,
    });
    return { store: TestBed.inject(RecapsService), api: api.mock };
  }

  it('knows which are new until the page is opened, and finds the one of a date', async () => {
    const { store } = setup();
    await store.refreshQuietly();
    expect(store.loaded()).toBe(true);
    expect(store.days()).toBe(60);
    expect(store.fresh().map((r) => r.id)).toEqual([6]);
    expect(store.bySession().get(101)).toBe(6);
    await store.markSeen();
    expect(store.fresh()).toEqual([]);
  });

  it('counts every one as new for a student who never opened the page', async () => {
    const { store } = setup({ list: recapsList() });
    await store.refresh();
    expect(store.fresh().length).toBe(1);
  });

  it('shows in a school without recap videos only once there are notes', async () => {
    const { store, api } = setup({ list: recapsList({ data: [] }) }, false);
    await store.refreshQuietly();
    expect(store.enabled()).toBe(false);
    api.list.mockResolvedValue(recapsList({ data: [notes()] }));
    await store.refreshQuietly();
    expect(store.enabled()).toBe(true);
  });

  it('always shows in a school that adds videos', () => {
    expect(setup().store.enabled()).toBe(true);
  });

  it('stays quiet when the server fails', async () => {
    const fail = vi.fn().mockRejectedValue(new Error('x'));
    const { store } = setup({ list: fail, seen: fail });
    await store.refreshQuietly();
    await store.markSeen();
    expect(store.loaded()).toBe(false);
    expect(store.seenAt()).toBeNull();
    await expect(store.refresh()).rejects.toThrow();
  });

  it('starts empty for the next person who logs in', async () => {
    const { store } = setup();
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    await store.refresh();
    expect(store.loaded()).toBe(true);
    session.user.set({ ...studentUser, id: 2 });
    expect(store.loaded()).toBe(false);
    expect(store.recaps()).toEqual([]);
  });

  it('drops an answer about the person before that comes late', async () => {
    const { store, api } = setup();
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const { promise, resolve } = later();
    const answer = await api.list();
    api.list.mockReturnValueOnce(promise);
    const asked = store.refresh();
    session.user.set({ ...studentUser, id: 2 });
    resolve(answer as never);
    await asked;
    expect(store.loaded()).toBe(false);
    expect(store.recaps()).toEqual([]);

    // The same for the mark that they have been seen.
    const seen = later<{ seen_at: string }>();
    api.seen.mockReturnValueOnce(seen.promise);
    const marked = store.markSeen();
    session.user.set({ ...studentUser, id: 3 });
    seen.resolve({ seen_at: '2026-12-22T10:00:00+00:00' });
    await marked;
    expect(store.seenAt()).toBeNull();
  });
});
