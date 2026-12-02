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

  it('a field that does not reach an engine cannot change its decision', async () => {
    // The walkthrough draws a field falling away exactly when reaches() says it does.
    // Hold that to the real evaluators for every engine and every such field: the
    // evaluators are built with viaWire(), so this would only fail if one stopped being.
    const swept: string[] = [];
    for (const engine of ENGINES) {
      const ev = await engine.prepare(DEFAULT_SCENARIO, ALL);
      for (const req of REQUESTS) {
        for (const field of REQUEST_FIELDS) {
          if (reaches(engine, req, field)) continue;
          if (field !== 'hour') throw new Error(`unexpected unreached field ${field}`);
          swept.push(`${engine.meta.id}`);
          const first = (await ev.decide({ ...req, context: { ...req.context, hour: 0 } }))
            .decision;
          for (let hour = 1; hour < 24; hour++) {
            const r = await ev.decide({ ...req, context: { ...req.context, hour } });
            expect(r.decision, `${engine.meta.id} ${JSON.stringify(req)} @${hour}`).toBe(first);
          }
        }
      }
    }
    expect(new Set(swept)).toEqual(new Set(['rebac']));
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

  it('the printed call shows the hour exactly when the hour reaches the engine', () => {
    // The lane prints wire().code. If the printed call and the payload drifted apart, a
    // lane could show an hour the engine never received, or hide one it did.
    for (const engine of ENGINES) {
      for (const req of REQUESTS.slice(0, 6)) {
        const { code } = engine.wire({ ...req, context: { ...req.context, hour: 17 } });
        expect(code).toContain(req.subject);
        expect(code).toContain(req.resource);
        expect(code.includes('17'), engine.meta.id).toBe(reaches(engine, req, 'hour'));
      }
    }
  });
});
