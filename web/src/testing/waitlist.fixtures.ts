import {
  ClassWaitlist,
  FullClass,
  MyWaitlistEntry,
  TermPlaces,
  WaitlistEntry,
} from '../app/core/school.model';
import { classSummary } from './fixtures';

export function waitlistEntry(over: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: 3,
    student: { id: 30, name: 'Ana Gil' },
    role: 'follower',
    since: '2026-12-20T10:00:00Z',
    by_school: false,
    in_terms: [],
    ...over,
  };
}

export function termPlaces(over: Partial<TermPlaces> = {}): TermPlaces {
  return {
    id: 7,
    name: 'Autumn',
    capacity: 10,
    taken: 10,
    expected: 0,
    free: 0,
    full_for: over.free === undefined ? ['leader', 'follower', 'both'] : [],
    ...over,
  };
}

export function classWaitlist(over: Partial<ClassWaitlist> = {}): ClassWaitlist {
  return { data: [waitlistEntry()], terms: [termPlaces()], ...over };
}

export function myWaitlistEntry(over: Partial<MyWaitlistEntry> = {}): MyWaitlistEntry {
  return {
    id: 3,
    class: classSummary(),
    role: 'follower',
    since: '2026-12-20T10:00:00Z',
    ...over,
  };
}

export function fullClass(over: Partial<FullClass> = {}): FullClass {
  return {
    class: classSummary(),
    roles: ['leader', 'follower', 'both'],
    role: 'follower',
    ...over,
  };
}
