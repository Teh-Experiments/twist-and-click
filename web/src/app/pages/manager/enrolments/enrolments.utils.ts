import { Injectable } from '@angular/core';
import { ClassWithCounts } from '../../../core/school.model';
import { weekdayNames } from '../../../shared/dates.utils';
import { withoutRole } from '../../../shared/labels.utils';
import { RoomSearch, roomGroups } from './room-finder/room-finder.utils';

export interface RoleGap {
  role: 'leader' | 'follower';
  count: number;
}

/** Classes under one heading: a weekday or, while finding a place, how well they suit the student. */
export interface EnrolmentGroup {
  id: string;
  /** The weekday; empty for a translated heading. */
  name: string;
  /** A translation key, instead of the name. */
  key?: string;
  classes: ClassWithCounts[];
}

/** The role balance of each class, and the classes grouped by weekday or by who they suit. */
@Injectable({ providedIn: 'root' })
export class EnrolmentsService {
  /** Which role is short, and by how many, counting students who dance both roles as flexible. */
  gap(c: ClassWithCounts): RoleGap | null {
    if (!c.discipline.partnered || !c.counts.total) return null;
    const count = Math.abs(c.counts.leader - c.counts.follower) - c.counts.both;
    if (count <= 0) return null;
    return { role: c.counts.leader < c.counts.follower ? 'leader' : 'follower', count };
  }

  /** Students whose role nobody has said, so it can't be told whether the class is balanced. */
  withoutRole(c: ClassWithCounts): number {
    return c.discipline.partnered ? withoutRole(c.counts) : 0;
  }

  /** The weekdays that have classes, optionally only the classes short of a role (or with students without one) or that someone waits for. */
  byWeekday(
    classes: ClassWithCounts[],
    only: { unbalanced: boolean; waited: boolean },
    lang: string,
  ): EnrolmentGroup[] {
    return weekdayNames(lang)
      .map((name, i) => ({
        id: `day-${i + 1}`,
        name,
        classes: classes.filter(
          (c) =>
            c.weekday === i + 1 &&
            (!only.unbalanced || this.gap(c) || this.withoutRole(c)) &&
            (!only.waited || c.waiting),
        ),
      }))
      .filter((d) => d.classes.length);
  }

  /** The classes that suit a student someone asks about, the best first. */
  byFit(classes: ClassWithCounts[], search: RoomSearch): EnrolmentGroup[] {
    return roomGroups(classes, search).map(({ fit, classes: found }) => ({
      id: fit,
      name: '',
      key:
        `enrolments.finder.fit.${fit}` +
        (search.role && (fit === 'needed' || fit === 'uneven') ? `.${search.role}` : ''),
      classes: found,
    }));
  }
}
