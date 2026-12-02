import { describe, expect, it } from 'vitest';
import { CASES } from './cases';
import { SCENES } from './scenes';
import { expectedDecision } from './oracle';
import { DEFAULT_SCENARIO, STEPS } from './scenario';
import { cedarEngine } from '../engines/cedar';
import { casbinEngine } from '../engines/casbin';
import { regoEngine } from '../engines/rego';
import { rebacConditionsEngine, rebacEngine } from '../engines/rebac';

const ALL = STEPS[STEPS.length - 1].requirements;
const ENGINES = [cedarEngine, regoEngine, casbinEngine, rebacEngine, rebacConditionsEngine];
const scene = (id: string) => SCENES.find((s) => s.id === id)!;

describe('the production cases', () => {
  it('every case cites at least one https source and is written in both languages', () => {
    for (const c of CASES) {
      expect(c.sources.length, c.id).toBeGreaterThan(0);
      for (const s of c.sources) expect(new URL(s.url).protocol, c.id).toBe('https:');
      for (const l of [c.title, c.problem, c.how, ...(c.fact ? [c.fact] : [])]) {
        expect(l.en.trim(), c.id).not.toBe('');
        expect(l.ja.trim(), c.id).not.toBe('');
      }
    }
  });

  it('a case that links a moment links one that exists', () => {
    for (const c of CASES) if (c.scene) expect(SCENES.map((s) => s.id)).toContain(c.scene);
  });

  it('the moment a case links turns on that case’s rule', () => {
    // "Play this" claims the moment is an instance of the case's rule. Hold that to the
    // oracle: taking the rule away must change the answer, or the moment does not
    // depend on the rule at all and the link is decoration.
    for (const c of CASES) {
      if (!c.scene || !c.rule) continue;
      const req = scene(c.scene).req;
      const withAll = expectedDecision(DEFAULT_SCENARIO, ALL, req);
      if (c.rule === 'default') {
        expect(withAll, c.id).toBe('deny');
        continue;
      }
      const without = expectedDecision(
        DEFAULT_SCENARIO,
        ALL.filter((r) => r !== c.rule),
        req,
      );
      expect(without, `${c.id}: removing ${c.rule}`).not.toBe(withAll);
    }
  });
});

describe('the walkthrough moments', () => {
  it('only the 08:00 moment splits the engines, and only classic ReBAC is out', async () => {
    const splits: Record<string, string[]> = {};
    for (const s of SCENES) {
      const truth = expectedDecision(DEFAULT_SCENARIO, ALL, s.req);
      const wrong: string[] = [];
      for (const engine of ENGINES) {
        const ev = await engine.prepare(DEFAULT_SCENARIO, ALL);
        const r = await ev.decide(s.req);
        expect(r.error, `${engine.meta.id} on ${s.id}`).toBeUndefined();
        if (r.decision !== truth) wrong.push(engine.meta.id);
      }
      if (wrong.length) splits[s.id] = wrong;
    }
    expect(splits).toEqual({ early: ['rebac'] });
  });
});
