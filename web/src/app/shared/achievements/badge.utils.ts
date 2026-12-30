import {
  BadgeBoard,
  BadgeFamily,
  BadgeState,
  SchoolAward,
} from '../../core/models/achievements.model';
import { Tone } from '../ui/tone.utils';

/** Each family of badges has its colour. */
export const FAMILY_TONE: Record<BadgeFamily, Tone> = {
  showing_up: 'brand',
  steady: 'mint',
  team_player: 'peach',
  exploring: 'sky',
  growing: 'pink',
  loyalty: 'stage',
};

/** The families, in the order they are shown. */
export const FAMILIES = Object.keys(FAMILY_TONE) as BadgeFamily[];

const BADGE_ICON: Record<string, string> = {
  classes: 'iconoirMusicDoubleNote',
  solid_term: 'iconoirShieldCheck',
  weeks: 'iconoirFireFlame',
  full_month: 'iconoirCalendarCheck',
  spot_saver: 'iconoirFlash',
  rescue: 'iconoirTimer',
  reliable: 'iconoirThumbsUp',
  made_up: 'iconoirRefreshDouble',
  new_style: 'iconoirCompass',
  both_roles: 'iconoirCommunity',
  double_bill: 'iconoirSparks',
  guest: 'iconoirPeaceHand',
  all_set: 'iconoirCheckCircle',
  level_up: 'iconoirArrowUpCircle',
  terms: 'iconoirHeart',
  anniversary: 'iconoirBirthdayCake',
};

/** The pictures a school can give its own badges. */
export const SCHOOL_ICON: Record<string, string> = {
  star: 'iconoirStar',
  heart: 'iconoirHeart',
  trophy: 'iconoirTrophy',
  crown: 'iconoirCrown',
  rocket: 'iconoirRocket',
  spark: 'iconoirSparks',
  gift: 'iconoirGift',
  cake: 'iconoirBirthdayCake',
  'thumbs-up': 'iconoirThumbsUp',
  flag: 'iconoirTriangleFlag',
  leaf: 'iconoirLeaf',
  shield: 'iconoirShield',
};

/** A badge ready to draw: one of the app's or one of the school's. */
export interface Medal {
  /** The badge's key, or "school:<award id>". */
  ref: string;
  icon: string;
  tone: Tone;
  /** The number on it: the step reached, or how many times ("×3"). */
  chip: string;
  /** A translation key for the app's badges; the name itself for the school's. */
  name: string;
  literal: boolean;
  earned: boolean;
  /** When it was last earned. */
  on: string | null;
}

/** The number a badge carries at a step: the step itself, or how many times for a repeated one. */
export function chipOf(badge: BadgeState, step?: number): string {
  const last = step ?? badge.earned.at(-1)?.step;
  if (last === undefined || badge.kind === 'once') return '';
  if (badge.kind === 'repeat') return last > 1 ? `×${last}` : '';
  return String(last);
}

/** One of the app's badges, at its highest step or at a given one. */
export function medalOf(badge: BadgeState, step?: number): Medal {
  const at = step === undefined ? badge.earned.at(-1) : badge.earned.find((e) => e.step === step);
  return {
    ref: badge.key,
    icon: BADGE_ICON[badge.key] ?? 'iconoirMedal',
    tone: FAMILY_TONE[badge.family],
    chip: chipOf(badge, step),
    name: `badges.names.${badge.key}`,
    literal: false,
    earned: badge.earned.length > 0,
    on: at?.earned_on ?? null,
  };
}

export function schoolMedal(award: SchoolAward): Medal {
  return {
    ref: `school:${award.id}`,
    icon: SCHOOL_ICON[award.icon] ?? 'iconoirStar',
    tone: award.tone,
    chip: '',
    name: award.name,
    literal: true,
    earned: true,
    on: award.awarded_on,
  };
}

/** Everything they have, the latest first. */
export function earnedMedals(board: BadgeBoard): Medal[] {
  return [
    ...board.badges.filter((b) => b.earned.length).map((b) => medalOf(b)),
    ...board.school.map(schoolMedal),
  ].sort((a, b) => (b.on ?? '').localeCompare(a.on ?? ''));
}

/**
 * What they earned since they last looked, oldest first: each badge once, at
 * the highest step just reached.
 */
export function unseenMedals(board: BadgeBoard): Medal[] {
  const latest = new Map(board.unseen.map((u) => [u.ref, u.step]));
  return [...latest].flatMap(([ref, step]) => {
    const award = board.school.find((a) => `school:${a.id}` === ref);
    if (award) return [schoolMedal(award)];
    const badge = board.badges.find((b) => b.key === ref);
    return badge ? [medalOf(badge, step)] : [];
  });
}

/** How many badges a person can pin, as many as fit in a row. */
export const MAX_PINNED = 5;

/** The badges to show first: the ones they pinned, or else their latest. */
export function shelf(board: BadgeBoard): Medal[] {
  const mine = earnedMedals(board);
  const pinned = board.pinned.flatMap((ref) => mine.find((m) => m.ref === ref) ?? []);
  return (pinned.length ? pinned : mine).slice(0, MAX_PINNED);
}

/** The full board when the API answered with one (not off, not hidden without it). */
export function boardOf(a: { enabled: boolean } | null | undefined): BadgeBoard | null {
  return a && a.enabled && 'badges' in a ? (a as BadgeBoard) : null;
}
