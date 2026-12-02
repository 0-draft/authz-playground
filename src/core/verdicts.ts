import type { Decision } from './scenario';

export interface Verdict {
  id: string;
  /** undefined while the engine is still answering. */
  decision?: Decision;
  error?: string;
}

export type Split =
  | { state: 'pending' }
  /** Every engine that answered gives the same decision. */
  | { state: 'agree'; decision: Decision; count: number }
  /** A strict minority disagrees with everyone else. */
  | { state: 'split'; minority: string[]; decision: Decision }
  /** As many allow as deny: there is no minority to single out. */
  | { state: 'tie' }
  /** Every engine failed: there is no answer to report, and nothing left to wait for. */
  | { state: 'failed' };

/**
 * Who is out of line for one request.
 *
 * An engine that failed has no answer, so it is neither counted nor singled out: its
 * "deny" is an error, not a vote. A tie names no minority, because calling either side
 * the odd one out would be a claim the data does not support.
 */
export function splitOf(verdicts: Verdict[]): Split {
  if (verdicts.some((v) => v.decision === undefined && v.error === undefined)) {
    return { state: 'pending' };
  }
  const answered = verdicts.filter((v) => v.error === undefined);
  const allow = answered.filter((v) => v.decision === 'allow').map((v) => v.id);
  const deny = answered.filter((v) => v.decision === 'deny').map((v) => v.id);
  if (answered.length === 0) return { state: 'failed' };
  if (allow.length === 0) return { state: 'agree', decision: 'deny', count: deny.length };
  if (deny.length === 0) return { state: 'agree', decision: 'allow', count: allow.length };
  if (allow.length === deny.length) return { state: 'tie' };
  return allow.length < deny.length
    ? { state: 'split', minority: allow, decision: 'allow' }
    : { state: 'split', minority: deny, decision: 'deny' };
}
