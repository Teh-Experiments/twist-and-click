import type { ClassSummary } from './enrolments.model';

/** The recap of a class date, a video, notes or both, as the API sends it (GET recaps, and on a class date). */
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
  /** Bytes of the video; 0 with only notes. */
  size: number;
  duration_seconds: number | null;
  published_at: string | null;
  /** The last day of the video; null without one, or when the school keeps them. */
  last_day: string | null;
  /** Null when there is no video to watch, only notes. */
  video_url: string | null;
  poster_url: string | null;
  /** The database knows it but the file is gone, after restoring a copy. Students get only its notes. */
  file_missing: boolean;
  /** The class was cancelled after someone had written or recorded it. */
  cancelled: boolean;
  /** On the list only: the student did not come to this class. */
  missed?: boolean;
}

export interface RecapsList {
  data: Recap[];
  /** When the reader last opened the Recaps page. */
  seen_at: string | null;
  /** Days the school keeps the videos, counted from the class; null for no last day, or without videos. */
  days: number | null;
  /** For managers: bytes taken and allowed. */
  space: { used: number; limit: number } | null;
}
