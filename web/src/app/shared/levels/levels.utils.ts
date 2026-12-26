import { RoleLevel, StyleLevels } from '../../core/models/levels.model';
import { formatDate, monthRange } from '../dates.utils';
import { disciplineTint } from '../discipline-colour.utils';

/** One level on a role's path. */
export interface PathStep {
  name: string;
  /** "Jan – Jun 2026" for a level they left; the month they started for the one they are in. */
  when: string;
  current: boolean;
}

/** One role of a style, ready to draw. */
export interface RoleView {
  /** Translation key of the role; null in a style danced alone. */
  label: string | null;
  level: string;
  step: number;
  /** Levels on the style's ladder. */
  of: number;
  /** They stand on the last level of a ladder of several. */
  top: boolean;
  active: boolean;
  /** Since when they are in that level; for a role they left, until when. */
  when: { key: 'levels.since' | 'levels.until'; date: string };
  /** The levels it went through, when more than one. */
  path: PathStep[];
}

export interface StyleView {
  id: number;
  name: string;
  tint: string;
  active: boolean;
  roles: RoleView[];
}

function month(date: string, lang: string): string {
  return formatDate(date, lang, { month: 'short', year: 'numeric' });
}

function roleView(role: RoleLevel, of: number, lang: string): RoleView {
  const last = role.steps.find((s) => s.level.id === role.level.id)?.until ?? role.since;
  return {
    label: role.role ? `roles.${role.role}` : null,
    level: role.level.name,
    step: role.step,
    of,
    top: of > 1 && role.step === of,
    active: role.active,
    when: role.active
      ? { key: 'levels.since', date: month(role.since, lang) }
      : { key: 'levels.until', date: month(last, lang) },
    path: role.steps.length > 1 ? rolePath(role, lang) : [],
  };
}

/** Every level a role went through, the oldest first, with when. */
export function rolePath(role: RoleLevel, lang: string): PathStep[] {
  return role.steps.map((s) => ({
    name: s.level.name,
    when: s.current ? month(s.since, lang) : monthRange(s.since, s.until ?? s.since, lang),
    current: s.current,
  }));
}

/** A student's levels as the page draws them: a tile per style, a column per role. */
export function levelViews(styles: StyleLevels[], lang: string): StyleView[] {
  return styles.map((s) => ({
    id: s.discipline.id,
    name: s.discipline.name,
    tint: disciplineTint(s.discipline),
    active: s.active,
    roles: s.roles.map((r) => roleView(r, s.ladder.length, lang)),
  }));
}
