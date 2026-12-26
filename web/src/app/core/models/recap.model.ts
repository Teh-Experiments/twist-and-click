import type { ClassSummary } from './enrolments.model';

/** Class recap videos, as the API sends them (GET recaps, and on a class date). */
export interface Recap {
  id: number;
  session_id: number;
  date: string;
  start: string;
  end: string;
  class: ClassSummary;
  note: string | null;
  /** Who added it; null when their account is gone. */
  author: string | null;
  /** Bytes. */
  size: number;
  duration_seconds: number | null;
  published_at: string | null;
  /** The last day it can be watched; null when the school keeps them. */
  last_day: string | null;
  video_url: string;
  poster_url: string | null;
  /** The database knows it but the file is gone, after restoring a copy. Students never get these. */
  file_missing: boolean;
  /** On the list only: the student did not come to this class. */
  missed?: boolean;
}

export interface RecapsList {
  data: Recap[];
  /** When the reader last opened the Recaps page. */
  seen_at: string | null;
  /** Days the school keeps recaps, counted from the class; null for no last day. */
  days: number | null;
  /** For managers: bytes taken and allowed. */
  space: { used: number; limit: number } | null;
}
