import { TestBed } from '@angular/core/testing';
import { studentUser } from '../../testing/fixtures';
import { provideTestApp } from '../../testing/providers';
import { ownAnswers, ownSignal } from './own.utils';
import { SessionService } from './session.service';

describe('ownSignal', () => {
  it('starts empty again when someone else logs in, and only then', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const badges = TestBed.runInInjectionContext(() => ownSignal<string[]>([]));
    badges.set(['first']);
    // The same person, with a new name.
    session.user.set({ ...studentUser, id: 1, name: 'Ana Gil' });
    expect(badges()).toEqual(['first']);
    session.user.set(null);
    session.user.set({ ...studentUser, id: 2 });
    expect(badges()).toEqual([]);
  });
});

describe('ownAnswers', () => {
  it('tells whether the person who asked is still the one logged in', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const session = TestBed.inject(SessionService);
    session.user.set({ ...studentUser, id: 1 });
    const mine = TestBed.runInInjectionContext(() => ownAnswers())();
    session.user.set({ ...studentUser, id: 1, name: 'Ana Gil' });
    expect(mine()).toBe(true);
    session.user.set({ ...studentUser, id: 2 });
    expect(mine()).toBe(false);
  });
});
