import { Recap, RecapsList } from '../app/core/models/recap.model';
import { classSummary } from './fixtures';

/** Example recaps, videos and notes, for tests. */

export function recap(over: Partial<Recap> = {}): Recap {
  return {
    id: 5,
    session_id: 100,
    date: '2026-12-15',
    start: '19:00',
    end: '20:00',
    class: classSummary(),
    note: 'Swingout from closed',
    author: 'Marta',
    size: 60_000_000,
    duration_seconds: 125,
    published_at: '2026-12-15T20:30:00Z',
    last_day: '2027-02-13',
    video_url: 'api/recaps/5/video',
    poster_url: 'api/recaps/5/poster?v=abc',
    file_missing: false,
    cancelled: false,
    ...over,
  };
}

export function recapsList(over: Partial<RecapsList> = {}): RecapsList {
  return { data: [recap()], seen_at: null, days: 60, space: null, ...over };
}

/** A recap that is only notes, without a video. */
export function notes(over: Partial<Recap> = {}): Recap {
  return recap({
    size: 0,
    duration_seconds: null,
    last_day: null,
    video_url: null,
    poster_url: null,
    ...over,
  });
}
