import { describe, expect, it } from 'vitest';
import { splitOf } from './verdicts';

describe('splitOf', () => {
  it('waits for every engine before saying anything', () => {
    expect(splitOf([{ id: 'a', decision: 'deny' }, { id: 'b' }])).toEqual({ state: 'pending' });
  });

  it('names the strict minority', () => {
    expect(
      splitOf([
        { id: 'a', decision: 'deny' },
        { id: 'b', decision: 'deny' },
        { id: 'c', decision: 'allow' },
      ]),
    ).toEqual({ state: 'split', minority: ['c'], decision: 'allow' });
  });

  it('names no minority on a tie', () => {
    // Four engines answer while Rego is still loading, so 2-2 is reachable.
    expect(
      splitOf([
        { id: 'a', decision: 'deny' },
        { id: 'b', decision: 'deny' },
        { id: 'c', decision: 'allow' },
        { id: 'd', decision: 'allow' },
      ]).state,
    ).toBe('tie');
  });

  it('does not count a failed engine as a deny vote', () => {
    // Without this, one allow against two failures would be singled out as the odd one.
    expect(
      splitOf([
        { id: 'a', decision: 'deny', error: 'boom' },
        { id: 'b', decision: 'deny', error: 'boom' },
        { id: 'c', decision: 'allow' },
      ]),
    ).toEqual({ state: 'agree', decision: 'allow', count: 1 });
  });

  it('reports that every engine failed rather than that it is still waiting', () => {
    expect(
      splitOf([
        { id: 'a', decision: 'deny', error: 'boom' },
        { id: 'b', decision: 'deny', error: 'boom' },
      ]).state,
    ).toBe('failed');
  });
});
