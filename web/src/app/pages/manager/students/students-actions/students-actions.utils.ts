import { Student } from '../../../../core/school.model';
import {
  ACCOUNT_STATES,
  accountState,
} from '../../../../shared/account-status/account-status.utils';
import {
  badgesFor,
  DisciplineBadge,
  studentBadges,
} from '../discipline-badges/discipline-badges.utils';

type Translate = (key: string, params?: Record<string, unknown>) => string;

/** Those a reminder to sign up can go to: active, with no class in the list's term. */
export function remindable(rows: readonly Student[]): Student[] {
  return rows.filter((s) => s.active && !s.enrolments_count);
}

/** Those to invite: active, and nobody has sent them an invitation yet. */
export function uninvited(rows: readonly Student[]): Student[] {
  return rows.filter((s) => s.active && s.never_invited);
}

/** Those an invitation can go to again: active, with no password yet. */
export function invitable(rows: readonly Student[]): Student[] {
  return rows.filter((s) => s.active && s.invitation_pending);
}

/** The status the list shows, as its translation key. */
export function statusKey(s: Student): string {
  const state = accountState(s, s.enrolments_count ?? 0);
  return state ? ACCOUNT_STATES[state].text : 'students.filters.enrolled';
}

/**
 * The students as spreadsheet rows, headings first: contact details,
 * status, the disciplines and levels of their classes, the figures, and the
 * disciplines of the term before when there is one ("Lindy hop: Open,
 * Advanced; Solo jazz").
 */
export function studentsCsv(
  rows: readonly Student[],
  badges: Map<number, DisciplineBadge>,
  t: Translate,
  previousTerm: string | null,
): (string | number | null)[][] {
  const head = [
    t('students.columns.name'),
    t('auth.email'),
    t('students.phone'),
    t('students.columns.status'),
    t('students.columns.disciplines'),
    t('students.classes'),
    t('students.absences'),
    ...(previousTerm ? [t('students.csvBefore', { term: previousTerm })] : []),
  ];
  const levels = (s: Student) =>
    studentBadges({ ...s, previous_discipline_ids: [] }, badges)
      .map((b) => (b.levels?.length ? `${b.name}: ${b.levels.join(', ')}` : b.name))
      .join('; ');
  const before = (s: Student) =>
    badgesFor(s.previous_discipline_ids, badges)
      .map((b) => b.name)
      .join('; ');
  return [
    head,
    ...rows.map((s) => [
      s.name,
      s.email,
      s.phone,
      t(statusKey(s)),
      levels(s),
      s.enrolments_count ?? 0,
      s.absences_count ?? 0,
      ...(previousTerm ? [before(s)] : []),
    ]),
  ];
}
