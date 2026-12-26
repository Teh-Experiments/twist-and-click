import { TestBed } from '@angular/core/testing';
import { availableSpot, studentUser } from '../../testing/fixtures';
import { later } from '../../testing/providers';
import { StudentApiService } from './student-api.service';
import { StudentSpotsService } from './student-spots.service';
import { SessionService } from './session.service';

describe('StudentSpotsService', () => {
  const spots = vi.fn();
  let service: StudentSpotsService;

  beforeEach(() => {
    spots.mockReset();
    TestBed.configureTestingModule({
      providers: [{ provide: StudentApiService, useValue: { spots } }],
    });
    service = TestBed.inject(StudentSpotsService);
  });

  it('keeps the spots the student can take', async () => {
    const spot = availableSpot();
    spots.mockResolvedValue({
      enabled: true,
      available: [spot],
      mine: [],
      timezone: 'Europe/Madrid',
    });
    await service.refresh();
    expect(service.available()).toEqual([spot]);
    expect(service.timezone()).toBe('Europe/Madrid');
    expect(service.enabled()).toBe(true);
  });

  it('shows none when the school turned open spots off', async () => {
    spots.mockResolvedValue({
      enabled: false,
      available: [availableSpot()],
      mine: [],
      timezone: 'UTC',
    });
    await service.refresh();
    expect(service.enabled()).toBe(false);
    expect(service.available()).toEqual([]);
  });

  it('keeps what it had when the call fails', async () => {
    spots.mockRejectedValue(new Error('offline'));
    await service.refresh();
    expect(service.available()).toEqual([]);
    expect(service.enabled()).toBe(true);
  });

  it('starts empty for the next person who logs in', async () => {
    spots.mockResolvedValue({ enabled: true, available: [availableSpot()], timezone: 'UTC' });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    await service.refresh();
    expect(service.available()).toHaveLength(1);
    session.user.set({ ...studentUser, id: 2 });
    expect(service.available()).toEqual([]);
  });

  it('drops an answer about the person before that comes late', async () => {
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const { promise, resolve } = later<unknown>();
    spots.mockReturnValueOnce(promise);
    const asked = service.refresh();
    session.user.set({ ...studentUser, id: 2 });
    resolve({ enabled: true, available: [availableSpot()], timezone: 'UTC' });
    await asked;
    expect(service.available()).toEqual([]);
  });
});
