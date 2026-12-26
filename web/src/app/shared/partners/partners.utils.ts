import { DanceRole, Enrolment } from '../../core/school.model';
import { isEnded } from '../enrolment.utils';

/** The role that goes with this one; "both" goes with anyone. */
export function partnerRole(role: DanceRole | null): DanceRole {
  return role === 'leader' ? 'follower' : role === 'follower' ? 'leader' : 'both';
}

/** Can two students with these roles dance together? */
export function rolesFit(one: DanceRole | null, other: DanceRole | null): boolean {
  if (!one || !other) return false;
  return one === 'both' || other === 'both' || one !== other;
}

/** A roster's enrolments that still count, by student. */
export function currentByStudent(roster: Enrolment[], today: string): Map<number, Enrolment> {
  return new Map(roster.filter((e) => !isEnded(e, today)).map((e) => [e.user_id, e]));
}
