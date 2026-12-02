import { describe, expect, it } from 'vitest';
import { cedarEngine } from '../engines/cedar';
import { casbinEngine } from '../engines/casbin';
import { regoEngine } from '../engines/rego';
import { rebacConditionsEngine, rebacEngine } from '../engines/rebac';
import { DEFAULT_SCENARIO, STEPS, enumerateRequests } from './scenario';
import { REQUEST_FIELDS, reaches } from './wire';

const ENGINES = [cedarEngine, regoEngine, casbinEngine, rebacEngine, rebacConditionsEngine];
const REQUESTS = enumerateRequests(DEFAULT_SCENARIO);
const ALL = STEPS[STEPS.length - 1].requirements;

describe('what reaches each engine', () => {
  it('every engine is given the subject, the action and the resource', () => {
    for (const engine of ENGINES) {
      for (const field of ['subject', 'action', 'resource'] as const) {
        expect(reaches(engine, REQUESTS[0], field), `${engine.meta.id} ${field}`).toBe(true);
      }
    }
  });

  it('the hour reaches every engine except classic ReBAC', () => {
    const carried = ENGINES.filter((e) => reaches(e, REQUESTS[0], 'hour')).map((e) => e.meta.id);
    expect(carried).toEqual(['cedar', 'rego', 'casbin', 'rebac-cond']);
  });

  it('a field that does not reach classic ReBAC cannot change its decision', async () => {
    // This is what the animation claims when it drops the hour on the way into the
    // classic model. Checked through decide(), so an evaluator that read req directly
    // instead of its wire payload would be caught here.
    const ev = await rebacEngine.prepare(DEFAULT_SCENARIO, ALL);
    for (const req of REQUESTS) {
      const at = async (hour: number) =>
        (await ev.decide({ ...req, context: { ...req.context, hour } })).decision;
      const first = await at(0);
      for (let hour = 1; hour < 24; hour++) expect(await at(hour)).toBe(first);
    }
  });

  it('a field that reaches the conditions model does change some decision', async () => {
    // The counterpart: without it, a wire that carried the hour but an evaluator that
    // ignored it would pass the test above for the wrong reason.
    const ev = await rebacConditionsEngine.prepare(DEFAULT_SCENARIO, ALL);
    let changed = 0;
    for (const req of REQUESTS) {
      const a = await ev.decide({ ...req, context: { ...req.context, hour: 8 } });
      const b = await ev.decide({ ...req, context: { ...req.context, hour: 12 } });
      if (a.decision !== b.decision) changed++;
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('every engine prints a call that names the subject and the resource', () => {
    for (const engine of ENGINES) {
      const { code } = engine.wire(REQUESTS[0]);
      expect(code).toContain(REQUESTS[0].subject);
      expect(code).toContain(REQUESTS[0].resource);
    }
    expect(REQUEST_FIELDS).toHaveLength(4);
  });
});
