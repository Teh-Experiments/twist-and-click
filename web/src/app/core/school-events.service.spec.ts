import { TestBed } from '@angular/core/testing';
import { eventsList, schoolEvent } from '../../testing/events.fixtures';
import { studentUser } from '../../testing/fixtures';
import { mockService, StandIns, UNUSED, later } from '../../testing/providers';
import { EventsApiService } from './events-api.service';
import { SchoolEventsService } from './school-events.service';
import { SessionService } from './session.service';

describe('SchoolEventsService', () => {
  function setup(methods: StandIns<EventsApiService>) {
    const { provider, mock } = mockService(EventsApiService, methods);
    TestBed.configureTestingModule({ providers: [provider] });
    return { store: TestBed.inject(SchoolEventsService), api: mock };
  }

  it('loads the events and whether they go in the calendar, and finds the new ones', async () => {
    const { store } = setup({
      list: eventsList({
        data: [
          schoolEvent({ id: 1, published_at: '2026-12-10T10:00:00Z' }),
          schoolEvent({ id: 2, published_at: '2026-12-01T10:00:00Z' }),
          schoolEvent({ id: 3, published_at: '2026-12-11T10:00:00Z', past: true }),
          schoolEvent({ id: 4, published_at: '2026-12-11T10:00:00Z', state: 'cancelled' }),
          schoolEvent({ id: 5, published_at: null }),
        ],
        seen_at: '2026-12-05T10:00:00Z',
        calendar: false,
      }),
    });
    await store.refresh();
    expect(store.loaded()).toBe(true);
    expect(store.calendar()).toBe(false);
    expect(store.fresh().map((e) => e.id)).toEqual([1]);
    store.seenAt.set(null);
    expect(store.fresh().map((e) => e.id)).toEqual([1, 2]);
  });

  it('keeps quiet when the menu cannot load them', async () => {
    const { store } = setup({ list: vi.fn().mockRejectedValue(new Error('offline')) });
    await expect(store.refreshQuietly()).resolves.toBeUndefined();
    expect(store.loaded()).toBe(false);
    await expect(store.refresh()).rejects.toThrow('offline');
  });

  it('marks the events seen', async () => {
    const { store } = setup({ seen: { seen_at: '2026-12-14T10:00:00Z' } });
    await store.markSeen();
    expect(store.seenAt()).toBe('2026-12-14T10:00:00Z');
  });

  it('keeps the dot when marking them seen fails', async () => {
    const { store } = setup({ seen: vi.fn().mockRejectedValue(new Error('x')) });
    await store.markSeen();
    expect(store.seenAt()).toBeNull();
  });

  it('puts them in the calendar or takes them out', async () => {
    const { store, api } = setup({ preferences: { calendar: false } });
    await store.setCalendar(false);
    expect(api.preferences).toHaveBeenCalledWith({ calendar: false });
    expect(store.calendar()).toBe(false);
  });

  it('starts empty for the next person who logs in', async () => {
    const { store } = setup({ list: eventsList({ data: [schoolEvent()] }) });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    await store.refresh();
    expect(store.events()).toHaveLength(1);
    session.user.set({ ...studentUser, id: 2 });
    expect(store.loaded()).toBe(false);
    expect(store.events()).toEqual([]);
  });

  it('drops an answer about the person before that comes late', async () => {
    const { store, api } = setup({ list: eventsList({ data: [schoolEvent()] }) });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const { promise, resolve } = later();
    api.list.mockReturnValueOnce(promise);
    const asked = store.refresh();
    session.user.set({ ...studentUser, id: 2 });
    resolve(eventsList({ data: [schoolEvent()], calendar: false }) as never);
    await asked;
    expect(store.events()).toEqual([]);
    expect(store.calendar()).toBe(true);
  });

  it('keeps what one person saves or sees away from the next one', async () => {
    const { store, api } = setup({ seen: UNUSED, preferences: UNUSED });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const seen = later<{ seen_at: string }>();
    const saved = later<{ calendar: boolean }>();
    api.seen.mockReturnValueOnce(seen.promise);
    api.preferences.mockReturnValueOnce(saved.promise);
    const both = [store.markSeen(), store.setCalendar(false)];
    session.user.set({ ...studentUser, id: 2 });
    seen.resolve({ seen_at: '2026-12-14T10:00:00Z' });
    saved.resolve({ calendar: false });
    await Promise.all(both);
    expect(store.seenAt()).toBeNull();
    expect(store.calendar()).toBe(true);
  });
});
