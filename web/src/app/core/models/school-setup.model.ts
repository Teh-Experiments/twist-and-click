/** Disciplines, rooms, terms, holidays, weekly classes and their dates. */
import type { ClassSummary, TeacherRef } from './enrolments.model';

export type TermPeriod = 'monthly' | 'bimonthly' | 'quarterly';
/** What a price is for: the whole term, each quarter, month or week, or each class date. */
export type PriceUnit = 'term' | 'quarter' | 'month' | 'week' | 'class';
export const PRICE_UNITS: PriceUnit[] = ['term', 'quarter', 'month', 'week', 'class'];
export type SessionStatus = 'scheduled' | 'cancelled';

export interface Level {
  id: number;
  discipline_id: number;
  name: string;
  position: number;
  /** With usage: active weekly classes at this level. */
  classes_count?: number;
  /** With usage: students enrolled at this level in the current term. */
  students_count?: number;
}

export interface Discipline {
  id: number;
  name: string;
  partnered: boolean;
  active: boolean;
  /** The colour the school chose (#rrggbb); null: the app picks one (autoColour). */
  colour: string | null;
  levels: Level[];
  /** With usage: active weekly classes. */
  classes_count?: number;
  /** With usage: students enrolled in the current term. */
  students_count?: number;
}

export interface Room {
  id: number;
  name: string;
  capacity: number | null;
  active: boolean;
}

/** A room with how it is used (rooms?usage=1). */
export interface RoomUsage extends Room {
  /** Active weekly classes in it, and their minutes a week. */
  classes_count: number;
  weekly_minutes: number;
  /** Its class with the most students enrolled in the current term, if any. */
  busiest: { class: ClassSummary; enrolled: number } | null;
}

export interface Term {
  id: number;
  name: string;
  /** YYYY-MM-DD */
  starts_on: string;
  ends_on: string;
  period: TermPeriod;
  /** The prices it offers for one weekly class, one per unit (e.g. 50 a month or 140 a quarter). */
  prices: PriceOption[];
  /** The option new enrolments get. */
  price_unit: PriceUnit;
  /** Its bundles, one row per bundle and option (see TermPrices for them grouped). */
  bundles: (PriceOption & { name: string; classes: number })[];
  /** What coming to a single class costs (from the list only). */
  visit_price?: number | null;
  /** Classes with their own price in this term (from the list only). */
  class_prices_count?: number;
  /** Those prices, one row per class and option (from the list only). */
  class_prices?: (PriceOption & { dance_class_id: number })[];
  sessions_count: number;
  /** Class dates a holiday cancels, and students enrolled (from the list only). */
  holiday_sessions_count?: number;
  students_count?: number;
  /** The one running today, or else the next one, or else the last one (from the list only). */
  current?: boolean;
}

/** A class in the form of a term: its room's capacity, and its own number of students there if it has one. */
export interface ClassLimit {
  class: ClassSummary;
  capacity: number | null;
  max_students: number | null;
}

/** The most students a class takes in a term; null for its room's capacity. */
export type ClassLimitInput = Pick<ClassLimit, 'max_students'> & { dance_class_id: number };

/** What the form of a term saves. The classes left out keep their number. */
export type TermInput = Partial<Term> & { limits?: ClassLimitInput[] };

export interface Holiday {
  id: number;
  name: string;
  starts_on: string;
  ends_on: string;
  /** Class dates it cancels (from the list only). */
  sessions_count?: number;
}

/** One class date a holiday cancels or puts back on. */
export interface HolidayDate {
  id: number;
  date: string;
  start: string;
  name: string;
}

/** What a holiday would do, before saving it: the class dates it cancels and who they touch. */
export interface HolidayPreview {
  sessions: HolidayDate[];
  /** The class dates that take place again when a saved holiday changes or goes. */
  restored: HolidayDate[];
  students: number;
  teachers: number;
  mail_configured: boolean;
  /** Who comes to one of the dates without an account: the app can't write to them. */
  visitors: { name: string; date: string }[];
}

/** A class's weekly times and room. */
export interface ClassTimes {
  weekday: number;
  starts_at: string;
  duration_minutes: number;
  room: { id: number; name: string };
}

/** Times and room a class will have from a date to come. */
export interface ScheduleChange extends ClassTimes {
  from_date: string;
}

export interface DanceClass {
  id: number;
  discipline_id: number;
  level_id: number;
  room_id: number;
  /** ISO weekday, 1 = Monday ... 7 = Sunday */
  weekday: number;
  /** HH:MM, school time */
  starts_at: string;
  duration_minutes: number;
  /** A name without an account, from before teacher accounts or for a teacher who has none. */
  teacher_name: string | null;
  /** Its teacher accounts. */
  teachers: TeacherRef[];
  open_spots_blocked: boolean;
  active: boolean;
  /** Its first day, when it was set to start on a later date. */
  starts_on: string | null;
  /** Its day, time or room is going to change. */
  schedule_change: ScheduleChange | null;
  discipline: Omit<Discipline, 'levels'>;
  level: Level;
  room: Room;
}

export type DanceClassInput = Omit<
  DanceClass,
  'id' | 'discipline' | 'level' | 'room' | 'teachers' | 'starts_on' | 'schedule_change'
> & {
  /** The first day of a new class, or of a new day, time, length or room. */
  from?: string;
  /** Emails the students and teachers about a new day, time, length or room. */
  notify?: boolean;
  /** Replaces the class's teacher accounts; left out, they stay as they are. */
  teacher_ids?: number[];
};

export interface ClassSession {
  id: number;
  term_id: number;
  /** Local date at the school, YYYY-MM-DD */
  date: string;
  /** Local start and end times at the school, HH:MM */
  start: string;
  end: string;
  starts_at: string;
  ends_at: string;
  status: SessionStatus;
  cancel_reason: 'holiday' | 'manual' | null;
  holiday: { id: number; name: string } | null;
  open_spots_blocked: boolean;
  /** What it is every other week, when only this date has another time or room. */
  usual: UsualTimes | null;
  /** When someone else teaches this date alone; `class` then has those teachers. */
  own_teachers?: OwnTeachers | null;
  class: ClassSummary;
}

/** For a date that someone else teaches. */
export interface OwnTeachers {
  /** Who teaches it every other week. */
  usual: string | null;
  /** The name of whoever teaches this date without an account. */
  guest: string | null;
}

/** The time and room of a weekly class, for a date that has others. */
export interface UsualTimes {
  start: string;
  end: string;
  duration_minutes: number;
  room: { id: number; name: string };
}

/** One price a term offers for a weekly class, such as 50 a month. */
export interface PriceOption {
  price_unit: PriceUnit;
  price: number;
  /** What two partners pay together for the class; null: the price each. */
  couple_price?: number | null;
}

/**
 * A price for several weekly classes taken together, per option: "Regular",
 * 2 classes a week, 95 a month or 270 a term.
 */
export interface BundleOffer {
  name: string;
  classes: number;
  prices: PriceOption[];
}

/**
 * A term's prices: the options it offers and its default, its bundles, and
 * each class's own price per option when it costs something else (missing =
 * the term's).
 */
export interface TermPrices {
  term: { id: number; name: string; price_unit: PriceUnit };
  options: PriceOption[];
  bundles: BundleOffer[];
  /** What someone not enrolled pays to come to a single class; null = no price for it. */
  visit_price: number | null;
  classes: { class: ClassSummary; prices: PriceOption[]; visit_price: number | null }[];
}

/** A term's prices to save. */
export interface TermPricesInput {
  options: PriceOption[];
  price_unit: PriceUnit | null;
  visit_price: number | null;
  classes: {
    dance_class_id: number;
    visit_price: number | null;
    prices: { price_unit: PriceUnit; price: number | null; couple_price: number | null }[];
  }[];
  bundles: {
    name: string;
    classes: number;
    prices: { price_unit: PriceUnit; price: number | null }[];
  }[];
  /** Yes to moving the students who paid in a way no longer offered (else a 409). */
  confirm?: boolean;
}
