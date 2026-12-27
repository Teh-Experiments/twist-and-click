import { DriftReason } from '../core/models/engagement.model';

/** Why a student may be drifting away, as a translation key and what goes in it. */
export function driftText(r: DriftReason): { key: string; params: Record<string, unknown> } {
  const key = `drifting.reasons.${r.kind}`;
  switch (r.kind) {
    case 'missed_row':
      return { key, params: { n: r.count } };
    case 'falling':
      return {
        key,
        params: { now: Math.round(r.now * 100), before: Math.round(r.before * 100) },
      };
    default:
      return { key, params: { term: r.term } };
  }
}
