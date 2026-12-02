import { useEffect, useState } from 'react';
import type { EngineMeta, EngineResult, WireCall } from '../core/engine';
import type { AccessRequest } from '../core/scenario';
import type { Scene } from '../core/scenes';
import { REQUEST_FIELDS, type RequestField } from '../core/wire';
import { hh } from '../core/day';
import { JOURNEY_FIELD, JOURNEY_PHASE, UI, fill, type Lang } from '../i18n';

export interface Lane {
  meta: EngineMeta;
  wire: WireCall;
  /** Which of the four request fields made it into the call. Measured, see reaches(). */
  carried: Record<RequestField, boolean>;
  /** undefined while the engine is still answering. */
  result?: EngineResult;
}

interface Props {
  lang: Lang;
  scenes: Scene[];
  scene: string;
  onScene(id: string): void;
  lanes: Lane[];
}

/** The beats of the animation. Each one is held long enough to be read. */
const PHASES = ['ask', 'pack', 'decide', 'verdict'] as const;
type Phase = (typeof PHASES)[number];
const BEAT_MS = 1400;

const chipText = (req: AccessRequest, f: RequestField) =>
  f === 'hour' ? hh(req.context.hour) : req[f];

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * One request, followed from the person who makes it into each of the five engines.
 *
 * Every frame is drawn from live data: the call each lane shows is the payload its
 * evaluator really passes, a field is shown falling away only when it provably does not
 * reach that call, and the verdicts are the engines' own answers.
 */
export function Journey({ lang, scenes, scene, onScene, lanes }: Props) {
  const t = (l: { en: string; ja: string }) => l[lang];
  const current = scenes.find((s) => s.id === scene) ?? scenes[0];
  const req = current.req;
  // The parent remounts this per scene, so a new scene always starts from the question.
  // With reduced motion there is no animation to watch: start on the answer.
  const [step, setStep] = useState(() => (reducedMotion() ? PHASES.length - 1 : 0));
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const phase: Phase = PHASES[step];
  const running = playing && step < PHASES.length - 1;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setStep((s) => s + 1), BEAT_MS);
    return () => clearTimeout(id);
  }, [running, step]);

  const done = lanes.every((l) => l.result);
  const allow = lanes.filter((l) => l.result?.decision === 'allow');
  const deny = lanes.filter((l) => l.result?.decision === 'deny');
  const minority = !done
    ? new Set<string>()
    : new Set(
        (allow.length === 0 || deny.length === 0 ? [] : allow.length < deny.length ? allow : deny)
          .filter((l) => !l.result?.error)
          .map((l) => l.meta.id),
      );
  const shown = (p: Phase) => PHASES.indexOf(phase) >= PHASES.indexOf(p);

  let summary = '';
  if (done) {
    if (minority.size === 0) {
      summary = fill(
        t(UI.journeyAgree),
        t(allow.length ? UI.allowWord : UI.denyWord),
        lanes.length,
      );
    } else {
      const odd = lanes.filter((l) => minority.has(l.meta.id));
      const dropped = odd.flatMap((l) => REQUEST_FIELDS.filter((f) => !l.carried[f]));
      summary = fill(
        t(UI.journeySplit),
        odd.map((l) => l.meta.name).join(', '),
        t(odd[0].result!.decision === 'allow' ? UI.allowWord : UI.denyWord),
      );
      if (dropped.includes('hour'))
        summary += ' ' + fill(t(UI.journeyDropped), hh(req.context.hour));
    }
  }

  return (
    <div className="journey" data-phase={phase}>
      <div className="journey-scenes" role="tablist" aria-label={t(UI.journeyScenes)}>
        {scenes.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.id === current.id}
            onClick={() => onScene(s.id)}
          >
            {t(s.title)}
          </button>
        ))}
      </div>

      <p className="journey-story">{t(current.story)}</p>

      <div className="journey-stage">
        <div className="j-request" aria-label={t(UI.journeyRequest)}>
          <span className="j-request-label">{t(UI.journeyRequest)}</span>
          <ul>
            {REQUEST_FIELDS.map((f) => (
              <li key={f} className={`j-chip j-${f}`}>
                <span className="j-chip-k">{t(JOURNEY_FIELD[f])}</span>
                <span className="j-chip-v">{chipText(req, f)}</span>
              </li>
            ))}
          </ul>
        </div>

        <ol className="j-lanes">
          {lanes.map((l, i) => {
            const r = l.result;
            const odd = minority.has(l.meta.id);
            return (
              <li
                key={l.meta.id}
                className="j-lane"
                style={{ ['--i' as string]: i }}
                data-odd={shown('verdict') && odd}
              >
                <span className="j-engine">{l.meta.name}</span>
                <span className="j-wire">
                  <span className="j-carried">
                    {REQUEST_FIELDS.map((f) => (
                      <span
                        key={f}
                        className="j-mini"
                        data-dropped={!l.carried[f]}
                        title={l.carried[f] ? undefined : t(UI.journeyNoSlot)}
                      >
                        {chipText(req, f)}
                      </span>
                    ))}
                    {REQUEST_FIELDS.some((f) => !l.carried[f]) && (
                      <span className="j-noslot">{t(UI.journeyNoSlot)}</span>
                    )}
                  </span>
                  <code className="j-code">{l.wire.code}</code>
                </span>
                <span className="j-why">{r ? (r.error ?? t(r.reason)) : t(UI.evaluating)}</span>
                <span className="j-verdict" data-d={r?.error ? 'error' : r?.decision}>
                  {r
                    ? t(
                        r.error
                          ? UI.failedWord
                          : r.decision === 'allow'
                            ? UI.allowWord
                            : UI.denyWord,
                      )
                    : '…'}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="journey-controls">
        <button
          type="button"
          onClick={() => {
            const still = reducedMotion();
            setStep(still ? PHASES.length - 1 : 0);
            setPlaying(!still);
          }}
        >
          {t(UI.journeyReplay)}
        </button>
        <button
          type="button"
          disabled={step === 0}
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.max(0, s - 1));
          }}
        >
          {t(UI.journeyBack)}
        </button>
        <button
          type="button"
          disabled={step === PHASES.length - 1}
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.min(PHASES.length - 1, s + 1));
          }}
        >
          {t(UI.journeyNext)}
        </button>
        <span className="journey-beat" aria-live="polite">
          {fill(t(UI.journeyBeat), step + 1, PHASES.length)} {t(JOURNEY_PHASE[phase])}
        </span>
      </div>

      <p className="journey-summary" data-split={minority.size > 0} aria-live="polite">
        {shown('verdict') ? summary : ' '}
      </p>
    </div>
  );
}
