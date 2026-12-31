import { ClassWithCounts } from '../../../../core/school.model';
import { AsText } from '../../../../shared/address-filter.utils';
import { isFull } from '../full-class/full-class.utils';

export type FinderRole = 'leader' | 'follower';

/** What to look for; null fields accept anything. */
export interface RoomSearch {
  levelId: number | null;
  role: FinderRole | null;
}

/** The search in the page's address: the level's id and the role, `12.leader`, either left out for any. */
export const SEARCH: AsText<RoomSearch> = {
  read: (text) => {
    const [level, role] = (text ?? '').split('.');
    return {
      levelId: Number(level) || null,
      role: role === 'leader' || role === 'follower' ? role : null,
    };
  },
  write: ({ levelId, role }) =>
    levelId || role ? [levelId ?? '', role].filter((part) => part !== null).join('.') : null,
};

/** How one more student would suit a class. */
export type RoomFit = 'needed' | 'room' | 'uneven' | 'full';

export interface RoomGroup {
  fit: RoomFit;
  classes: ClassWithCounts[];
}

const FITS: RoomFit[] = ['needed', 'room', 'uneven', 'full'];

/**
 * How one more student in that role would suit a class: it is short of the
 * role, it has room, it has room but would leave someone without a partner,
 * or it is full. Students who dance both roles even things out.
 */
export function roomFit(c: ClassWithCounts, role: FinderRole | null): RoomFit {
  const { leader, follower, both, total } = c.counts;
  if (isFull(c)) return 'full';
  if (!role || !c.discipline.partnered) return 'room';
  const [same, other] = role === 'leader' ? [leader, follower] : [follower, leader];
  if (other - same - both > 0) return 'needed';
  return same + 1 - other - both > 0 && total > 0 ? 'uneven' : 'room';
}

/** The classes of a level, those that suit the student best first; classes by day and time inside. */
export function roomGroups(classes: ClassWithCounts[], search: RoomSearch): RoomGroup[] {
  const found = classes.filter((c) => !search.levelId || c.level.id === search.levelId);
  return FITS.map((fit) => ({
    fit,
    classes: found.filter((c) => roomFit(c, search.role) === fit),
  })).filter((g) => g.classes.length);
}
