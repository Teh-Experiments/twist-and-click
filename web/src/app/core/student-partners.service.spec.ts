import { TestBed } from '@angular/core/testing';
import { myPartnerRequests, partnerRequest } from '../../testing/partners.fixtures';
import { studentUser } from '../../testing/fixtures';
import { mockService, UNUSED, StandIns, later } from '../../testing/providers';
import { StudentApiService } from './student-api.service';
import { StudentPartnersService } from './student-partners.service';
import { SessionService } from './session.service';

describe('StudentPartnersService', () => {
  function setUp(
    partnerRequests: StandIns<StudentApiService>['partnerRequests'] = myPartnerRequests({
      sent: [partnerRequest()],
    }),
  ) {
    const api = mockService(StudentApiService, {
      partnerRequests,
      askPartner: UNUSED,
      answerPartner: UNUSED,
      clearPartnerRequest: UNUSED,
    });
    TestBed.configureTestingModule({ providers: [api.provider] });
    return { store: TestBed.inject(StudentPartnersService), api: api.mock };
  }

  it('loads the requests and reloads them after each change', async () => {
    const { store, api } = setUp();
    expect(store.loaded()).toBe(false);
    await store.refresh();
    expect(store.loaded()).toBe(true);
    expect(store.sent()).toHaveLength(1);
    expect(store.received()).toEqual([]);
    await store.ask(10, 7, 'ben@example.com');
    expect(api.askPartner).toHaveBeenCalledWith({
      dance_class_id: 10,
      term_id: 7,
      email: 'ben@example.com',
    });
    await store.answer(partnerRequest({ id: 4 }), true);
    expect(api.answerPartner).toHaveBeenCalledWith(4, true);
    await store.clear(partnerRequest({ id: 5 }));
    expect(api.clearPartnerRequest).toHaveBeenCalledWith(5);
    expect(api.partnerRequests).toHaveBeenCalledTimes(4);
  });

  it('stays quiet when they cannot be loaded', async () => {
    const { store } = setUp(vi.fn().mockRejectedValue(new Error('down')));
    await store.refreshQuietly();
    expect(store.loaded()).toBe(false);
  });

  it('starts empty for the next person who logs in', async () => {
    const { store } = setUp();
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    await store.refresh();
    expect(store.sent()).toHaveLength(1);
    session.user.set({ ...studentUser, id: 2 });
    expect(store.loaded()).toBe(false);
    expect(store.sent()).toEqual([]);
  });

  it('drops an answer about the person before that comes late', async () => {
    const { store, api } = setUp();
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const { promise, resolve } = later();
    api.partnerRequests.mockReturnValueOnce(promise);
    const asked = store.refresh();
    session.user.set({ ...studentUser, id: 2 });
    resolve(myPartnerRequests({ sent: [partnerRequest()] }) as never);
    await asked;
    expect(store.loaded()).toBe(false);
    expect(store.sent()).toEqual([]);
  });

  it('keeps a request just sent when the list from before it comes late', async () => {
    const { store, api } = setUp();
    const { promise, resolve } = later();
    api.partnerRequests.mockReturnValueOnce(promise);
    const before = store.refresh();
    await store.ask(10, 7, 'ben@example.com');
    expect(store.sent()).toHaveLength(1);
    resolve(myPartnerRequests({ sent: [] }) as never);
    await before;
    expect(store.sent()).toHaveLength(1);
  });
});
