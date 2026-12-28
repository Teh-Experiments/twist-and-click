import {
  BoardContact,
  BoardInterested,
  BoardOptions,
  BoardPost,
  BulletinBoard,
} from '../app/core/models/board.model';
import { classSummary } from './fixtures';

/** Marta's, looking for a follower to enrol with. */
export function boardPost(over: Partial<BoardPost> = {}): BoardPost {
  return {
    id: 60,
    kind: 'class',
    name: 'Marta',
    discipline: { id: 1, name: 'Lindy Hop', colour: null },
    level: { id: 1, name: 'Beginners' },
    company: null,
    role: 'leader',
    class: classSummary(),
    term: { id: 7, name: 'Autumn' },
    weekdays: [],
    times: [],
    goals: [],
    until: '2026-12-31',
    interest: null,
    interested: [],
    ...over,
  };
}

export function practicePost(over: Partial<BoardPost> = {}): BoardPost {
  return boardPost({
    id: 61,
    kind: 'practice',
    name: 'Leo',
    company: 'person',
    class: null,
    term: null,
    weekdays: [1, 3],
    times: ['evening'],
    goals: ['technique'],
    ...over,
  });
}

export function boardInterested(over: Partial<BoardInterested> = {}): BoardInterested {
  return { id: 30, name: 'Iván Sanz', status: 'pending', ...over };
}

export function boardContact(over: Partial<BoardContact> = {}): BoardContact {
  return {
    id: 40,
    kind: 'practice',
    name: 'Leo Gil',
    email: 'leo@example.com',
    about: 'Lindy Hop Beginners',
    ...over,
  };
}

export function bulletinBoard(over: Partial<BulletinBoard> = {}): BulletinBoard {
  return { posts: [], mine: [], contacts: [], ...over };
}

export function boardOptions(over: Partial<BoardOptions> = {}): BoardOptions {
  return {
    classes: [{ term: { id: 7, name: 'Autumn' }, class: classSummary() }],
    styles: [
      {
        id: 1,
        name: 'Lindy Hop',
        partnered: true,
        levels: [
          { id: 1, name: 'Beginners' },
          { id: 2, name: 'Advanced' },
        ],
      },
      { id: 2, name: 'Solo jazz', partnered: false, levels: [{ id: 3, name: 'Open' }] },
    ],
    ...over,
  };
}
