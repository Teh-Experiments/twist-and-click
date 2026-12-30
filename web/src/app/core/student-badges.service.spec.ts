import { TestBed } from '@angular/core/testing';
import { board } from '../../testing/achievements.fixtures';
import { studentUser } from '../../testing/fixtures';
import { mockNotify, mockService, provideTestApp, later } from '../../testing/providers';
import { Achievements } from './models/achievements.model';
import { SessionService } from './session.service';
import { StudentApiService } from './student-api.service';
import { StudentBadgesService } from './student-badges.service';

describe('StudentBadgesService', () => {
  function setup(answer: unknown = board(), achievements = true) {
    const api = mockService(StudentApiService, {
      achievements: vi.fn().mockResolvedValue(answer),
      achievementsSeen: vi.fn().mockResolvedValue(null),
      achievementPreferences: vi.fn().mockResolvedValue(board({ pinned: ['weeks'] })),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    session.school.set({ name: 'Swing', timezone: 'Europe/Madrid', locale: 'es', achievements });
    return {
      badges: TestBed.inject(StudentBadgesService),
      api: api.mock,
      notify: notify.mock,
      session,
    };
  }

  it('loads the badges of the logged-in student', async () => {
    const { badges, api } = setup();
    expect(badges.board()).toBeNull();
    await badges.load();
    expect(api.achievements).toHaveBeenCalled();
    expect(badges.board()?.total).toBe(9);
    expect(badges.hidden()).toBe(false);
  });

  it('asks nothing when the school has achievements off', async () => {
    const { badges, api } = setup(board(), false);
    await badges.load();
    expect(badges.on()).toBe(false);
    expect(api.achievements).not.toHaveBeenCalled();
    expect(badges.board()).toBeNull();
  });

  it('has no board when the student hid achievements or the API fails', async () => {
    const hidden = setup({ enabled: true, hidden: true });
    await hidden.badges.load();
    expect(hidden.badges.hidden()).toBe(true);
    expect(hidden.badges.board()).toBeNull();

    TestBed.resetTestingModule();
    const failing = setup();
    failing.api.achievements.mockRejectedValue(new Error('down'));
    await failing.badges.load();
    expect(failing.badges.board()).toBeNull();
    expect(failing.notify.error).not.toHaveBeenCalled();
  });

  it('forgets the badges when someone else logs in', async () => {
    const { badges, session } = setup();
    await badges.load();
    session.user.set({ ...studentUser, id: 999 });
    expect(badges.board()).toBeNull();
  });

  it('marks the new badges as seen at once, even if saving fails', async () => {
    const { badges, api } = setup(board({ unseen: [{ ref: 'classes', step: 10 }] }));
    await badges.seen();
    expect(api.achievementsSeen).not.toHaveBeenCalled();

    await badges.load();
    api.achievementsSeen.mockRejectedValue(new Error('down'));
    await badges.seen();
    expect(badges.board()?.unseen).toEqual([]);
    expect(api.achievementsSeen).toHaveBeenCalled();
  });

  it('pins and unpins a badge', async () => {
    const { badges, api, notify } = setup(board({ pinned: ['classes'] }));
    await badges.togglePin('weeks');
    expect(api.achievementPreferences).not.toHaveBeenCalled();

    await badges.load();
    await badges.togglePin('weeks');
    expect(api.achievementPreferences).toHaveBeenCalledWith({ pinned: ['classes', 'weeks'] });
    expect(badges.board()?.pinned).toEqual(['weeks']);
    await badges.togglePin('weeks');
    expect(api.achievementPreferences).toHaveBeenLastCalledWith({ pinned: [] });
    api.achievementPreferences.mockRejectedValue(new Error('down'));
    await badges.togglePin('weeks');
    expect(notify.error).toHaveBeenCalled();
    // Not saved: as the API last had them.
    expect(badges.board()?.pinned).toEqual(['weeks']);
  });

  it('keeps two badges pinned one right after the other', async () => {
    const { badges, api } = setup(board({ pinned: [] }));
    await badges.load();
    const first = later<Achievements>();
    const second = later<Achievements>();
    api.achievementPreferences
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    const both = [badges.togglePin('weeks'), badges.togglePin('classes')];
    expect(api.achievementPreferences).toHaveBeenLastCalledWith({ pinned: ['weeks', 'classes'] });
    first.resolve(board({ pinned: ['weeks'] }));
    await both[0];
    expect(badges.board()?.pinned).toEqual(['weeks', 'classes']);
    second.resolve(board({ pinned: ['weeks', 'classes'] }));
    await both[1];
    expect(badges.board()?.pinned).toEqual(['weeks', 'classes']);

    // Neither saved: as they were.
    api.achievementPreferences.mockRejectedValue(new Error('down'));
    await Promise.all([badges.togglePin('weeks'), badges.togglePin('classes')]);
    expect(badges.board()?.pinned).toEqual(['weeks', 'classes']);
  });

  it('keeps a badge pinned while the badges were on their way', async () => {
    const { badges, api } = setup(board({ pinned: [] }));
    await badges.load();
    const old = later<Achievements>();
    api.achievements.mockReturnValueOnce(old.promise);
    const loading = badges.load();
    const saved = later<Achievements>();
    api.achievementPreferences.mockReturnValueOnce(saved.promise);
    const pinning = badges.togglePin('weeks');
    old.resolve(board({ pinned: [] }));
    await loading;
    expect(badges.board()?.pinned).toEqual(['weeks']);
    saved.resolve(board({ pinned: ['weeks'] }));
    await pinning;
    expect(badges.board()?.pinned).toEqual(['weeks']);
  });

  it('saves the choice to hide achievements, and fails when it is not saved', async () => {
    const { badges, api } = setup();
    await badges.load();
    api.achievementPreferences.mockResolvedValue({ enabled: true, hidden: true });
    await badges.setHidden(true);
    expect(api.achievementPreferences).toHaveBeenCalledWith({ hidden: true });
    expect(badges.hidden()).toBe(true);

    api.achievementPreferences.mockRejectedValue(new Error('down'));
    await expect(badges.setHidden(false)).rejects.toThrow('down');
    expect(badges.hidden()).toBe(true);
  });

  it('drops badges of the student before that come late', async () => {
    const { badges, api, session } = setup();
    const { promise, resolve } = later();
    api.achievements.mockReturnValueOnce(promise);
    const asked = badges.load();
    session.user.set({ ...studentUser, id: 999 });
    resolve(board() as never);
    await asked;
    expect(badges.board()).toBeNull();
  });

  it('keeps the badges of the next student when the one before saves or fails late', async () => {
    const { badges, api, session } = setup();
    const saved = later<unknown>();
    const failed = later<unknown>();
    api.achievementPreferences.mockReturnValueOnce(saved.promise);
    api.achievements.mockReturnValueOnce(failed.promise);
    const before = [badges.setHidden(true), badges.load()];
    session.user.set({ ...studentUser, id: 999 });
    await badges.load();
    expect(badges.board()?.total).toBe(9);
    saved.resolve({ enabled: true, hidden: true });
    failed.reject(new Error('down'));
    await Promise.all(before);
    expect(badges.hidden()).toBe(false);
    expect(badges.board()?.total).toBe(9);
  });
});
