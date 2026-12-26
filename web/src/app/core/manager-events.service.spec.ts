import { TestBed } from '@angular/core/testing';
import { manager } from '../../testing/fixtures';
import { mockService, later } from '../../testing/providers';
import { EventsApiService } from './events-api.service';
import { ManagerEventsService } from './manager-events.service';
import { SchoolEvent } from './models/event.model';
import { SessionService } from './session.service';

describe('ManagerEventsService', () => {
  const party = { id: 1, name: 'Party' } as SchoolEvent;

  function setup() {
    const api = mockService(EventsApiService, { all: { data: [party] } });
    TestBed.configureTestingModule({ providers: [api.provider] });
    return { service: TestBed.inject(ManagerEventsService), api: api.mock };
  }

  afterEach(() => vi.useRealTimers());

  it('loads the events once for pages opened one after another', async () => {
    const { service, api } = setup();
    await Promise.all([service.load(), service.load()]);
    await service.load();

    expect(service.events()).toEqual([party]);
    expect(service.loaded()).toBe(true);
    expect(api.all).toHaveBeenCalledTimes(1);
  });

  it('asks again after a minute, or after a change', async () => {
    vi.useFakeTimers();
    const { service, api } = setup();
    await service.load();

    vi.advanceTimersByTime(61_000);
    await service.load();
    expect(api.all).toHaveBeenCalledTimes(2);

    service.invalidate();
    await service.load();
    expect(api.all).toHaveBeenCalledTimes(3);
  });

  it('lets the page show a failure and tries again next time', async () => {
    const { service, api } = setup();
    api.all.mockRejectedValueOnce(new Error('offline'));

    await expect(service.load()).rejects.toThrow('offline');
    expect(service.loaded()).toBe(false);
    await service.load();
    expect(service.events()).toEqual([party]);
  });

  it('asks again for the next manager, whatever comes late for the one before', async () => {
    const { service, api } = setup();
    const session = TestBed.inject(SessionService);
    session.user.set({ ...manager, id: 1 });
    const { promise, resolve } = later();
    api.all.mockReturnValueOnce(promise);
    const before = service.load();
    session.user.set({ ...manager, id: 2 });
    await service.load();
    expect(api.all).toHaveBeenCalledTimes(2);
    resolve({ data: [] } as never);
    await before;
    expect(service.events()).toEqual([party]);
  });
});
