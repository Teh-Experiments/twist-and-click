/** The bulletin board: posts made only of options, and who is interested in them. */
import type { ClassSummary, DanceRole } from './enrolments.model';

/** class: to enrol in a class together; practice: to practise outside the classes. */
export type BoardKind = 'class' | 'practice';
export type BoardTime = 'morning' | 'afternoon' | 'evening';
/** Who they look for to practise: a person, several, or couples like their own. */
export type BoardCompany = 'person' | 'group' | 'couples';
export type BoardGoal = 'review' | 'technique' | 'choreography' | 'competition' | 'social';

export interface BoardPost {
  id: number;
  kind: BoardKind;
  /** Only the first name of whoever posted. */
  name: string;
  discipline: { id: number; name: string; colour: string | null };
  /** Null for any level. */
  level: { id: number; name: string } | null;
  /** Of those to practise, who they look for. */
  company: BoardCompany | null;
  /** What whoever posted dances; null when it makes no difference: a style without roles, a group or couples. */
  role: DanceRole | null;
  class: ClassSummary | null;
  term: { id: number; name: string } | null;
  /** Of those to practise; Monday is 1. Without any, any day; the same for the times. */
  weekdays: number[];
  times: BoardTime[];
  goals: BoardGoal[];
  /** Its last day on the board. */
  until: string;
  /** How the student's own interest in someone else's post is going. */
  interest: 'pending' | 'accepted' | 'declined' | null;
  /** Who is interested in their own post, but for those they said no to. */
  interested: BoardInterested[];
}

export interface BoardInterested {
  id: number;
  name: string;
  status: 'pending' | 'accepted';
}

/** Someone who said yes to the student, and how to write to them. */
export interface BoardContact {
  id: number;
  kind: BoardKind;
  name: string;
  email: string;
  /** The class, or the style they would practise. */
  about: string;
}

export interface BulletinBoard {
  posts: BoardPost[];
  mine: BoardPost[];
  contacts: BoardContact[];
}

/** What a post can be about. */
export interface BoardOptions {
  classes: { term: { id: number; name: string }; class: ClassSummary }[];
  styles: {
    id: number;
    name: string;
    partnered: boolean;
    levels: { id: number; name: string }[];
  }[];
}

/** A post as the form sends it: a class and term, or a style with when and what for. */
export interface NewBoardPost {
  kind: BoardKind;
  role: DanceRole | null;
  dance_class_id?: number;
  term_id?: number;
  discipline_id?: number;
  level_id?: number | null;
  company?: BoardCompany;
  weekdays?: number[];
  times?: BoardTime[];
  goals?: BoardGoal[];
}
