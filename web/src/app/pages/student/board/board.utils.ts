import { BoardCompany, BoardGoal, BoardPost, BoardTime } from '../../../core/models/board.model';
import { classTitle, weeklyTime } from '../../../shared/labels.utils';
import { weekdayNames } from '../../../shared/dates.utils';

export const BOARD_COMPANIES: readonly BoardCompany[] = ['person', 'group', 'couples'];
export const BOARD_TIMES: readonly BoardTime[] = ['morning', 'afternoon', 'evening'];
export const BOARD_GOALS: readonly BoardGoal[] = [
  'review',
  'technique',
  'choreography',
  'competition',
  'social',
];

/** What a post is about: "Lindy Hop · Beginners", or "Lindy Hop · Any level". */
export function postTitle(p: BoardPost, translate: (key: string) => string): string {
  if (p.class) return classTitle(p.class);
  return classTitle({
    discipline: p.discipline,
    level: p.level ?? { name: translate('board.anyLevel') },
  });
}

/** When: "Tuesday 19:00–20:00 · Autumn" for a class, "Mon, Wed · Evenings" or "Any day · Any time" to practise. */
export function postWhen(p: BoardPost, lang: string, translate: (key: string) => string): string {
  if (p.class) return [weeklyTime(p.class, lang), p.term?.name].filter(Boolean).join(' · ');
  const names = weekdayNames(lang, 'short');
  return [
    p.weekdays.map((d) => names[d - 1]).join(', ') || translate('board.anyDay'),
    p.times.map((t) => translate('board.times.' + t)).join(', ') || translate('board.anyTime'),
  ].join(' · ');
}

/** The translation key for who a post looks for: by what each one dances where that matters. */
export function looksForKey(p: BoardPost): string {
  return `board.looksFor.${p.role ?? p.company ?? 'person'}`;
}

/** The styles in some posts, by name, each once. */
export function stylesOf(posts: readonly BoardPost[]): BoardPost['discipline'][] {
  const byId = new Map(posts.map((p) => [p.discipline.id, p.discipline]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}
