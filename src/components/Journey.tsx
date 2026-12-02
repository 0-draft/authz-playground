import { useEffect, useState } from 'react';
import type { EngineMeta, EngineResult, WireCall } from '../core/engine';
import type { AccessRequest } from '../core/scenario';
import type { Scene } from '../core/scenes';
import { REQUEST_FIELDS, type RequestField } from '../core/wire';
import { splitOf } from '../core/verdicts';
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
  /** Bumped on every request to play, so asking for the scene already shown replays it. */
  run: number;
  onScene(id: string): void;
  lanes: Lane[];
  /** How many engines exist, loaded or not, so a partial agreement is not called total. */
  total: number;
}

/**
 * The beats of the animation and how long each is held. Packing is the longest: the
 * dropped field has to finish falling, one lane after another, before the engines answer.
 */
const PHASES = ['ask', 'pack', 'decide', 'verdict'] as const;
type Phase = (typeof PHASES)[number];
const HOLD_MS: Record<Phase, number> = { ask: 1300, pack: 2600, decide: 1700, verdict: 0 };
const LAST = PHASES.length - 1;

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
 *
 * The scene buttons live outside the keyed stage, so choosing a scene restarts the
 * animation without unmounting the button that keyboard focus is on.
 */
export function Journey({ lang, scenes, scene, run, onScene, lanes, total }: Props) {
  const t = (l: { en: string; ja: string }) => l[lang];
  const current = scenes.find((s) => s.id === scene) ?? scenes[0];
  // The live region sits outside the keyed stage. Inside it, every scene change and
  // replay created a fresh region, and one inserted already holding text is not read out.
  const [announce, setAnnounce] = useState('');
  return (
    <div className="journey">
      <div className="journey-scenes" role="group" aria-label={t(UI.journeyScenes)}>
        {scenes.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === current.id}
            onClick={() => onScene(s.id)}
          >
            {t(s.title)}
          </button>
        ))}
      </div>
      <p className="journey-story">{t(current.story)}</p>
      <Stage
        key={`${current.id}|${run}`}
        lang={lang}
        req={current.req}
        lanes={lanes}
        total={total}
        onAnnounce={setAnnounce}
      />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
    </div>
  );
}

function Stage({
  lang,
  req,
  lanes,
  total,
  onAnnounce,
}: {
  lang: Lang;
  req: AccessRequest;
  lanes: Lane[];
  total: number;
  onAnnounce(text: string): void;
}) {
  const t = (l: { en: string; ja: string }) => l[lang];
  // Remounted per scene and per replay, so it always starts from the question. With
  // reduced motion there is no animation to watch: start on the answer.
  const [step, setStep] = useState(() => (reducedMotion() ? LAST : 0));
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const phase: Phase = PHASES[step];
  const running = playing && step < LAST;

  useEffect(() => {
    if (!running) return;
    const id = setTimeout(() => setStep((s) => s + 1), HOLD_MS[phase]);
    return () => clearTimeout(id);
  }, [running, step, phase]);

  const split = splitOf(
    lanes.map((l) => ({ id: l.meta.id, decision: l.result?.decision, error: l.result?.error })),
  );
  const minority = new Set(split.state === 'split' ? split.minority : []);
  const failed = lanes.filter((l) => l.result?.error);
  const shown = (p: Phase) => step >= PHASES.indexOf(p);
  const word = (d: 'allow' | 'deny') => t(d === 'allow' ? UI.allowWord : UI.denyWord);

  // Only blame the hour when it measurably never reached the one engine that is out.
  const oddLanes = lanes.filter((l) => minority.has(l.meta.id));
  const blamesHour = oddLanes.length === 1 && !oddLanes[0].carried.hour;
  // Whom an agreement speaks for: every engine, only those that have loaded, or only
  // those that ran. Calling four engines "all" while a fifth is missing was the bug.
  const scope: 'all' | 'loaded' | 'ran' | undefined =
    split.state !== 'agree'
      ? undefined
      : failed.length > 0
        ? 'ran'
        : split.count < total
          ? 'loaded'
          : 'all';
  let summary = '';
  if (split.state === 'agree') {
    const d = word(split.decision);
    summary =
      scope === 'ran'
        ? fill(t(UI.journeyAgreeRan), d, split.count)
        : scope === 'loaded'
          ? fill(t(UI.journeyAgreePartial), d, split.count, total)
          : fill(t(UI.journeyAgree), d, split.count);
  } else if (split.state === 'tie') {
    summary = t(UI.journeyTie);
  } else if (split.state === 'split') {
    summary = fill(
      t(oddLanes.length === 1 ? UI.journeySplit : UI.journeySplitMany),
      oddLanes.map((l) => l.meta.name).join(', '),
      word(split.decision),
    );
    if (blamesHour) summary += ' ' + fill(t(UI.journeyDropped), hh(req.context.hour));
  }
  if (split.state !== 'pending' && failed.length > 0) {
    summary += ' ' + fill(t(UI.journeyFailed), failed.map((l) => l.meta.name).join(', '));
  }
  summary = summary.trim();
  const said = shown('verdict') ? summary : '';
  useEffect(() => onAnnounce(said), [said, onAnnounce]);

  return (
    <div className="journey-play" data-phase={phase}>
      <div className="journey-stage">
        <div className="j-request" role="group" aria-labelledby="j-request-label">
          <span className="j-request-label" id="j-request-label">
            {t(UI.journeyRequest)}
          </span>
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
            const dropped = REQUEST_FIELDS.filter((f) => !l.carried[f]);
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
                      <span key={f} className="j-mini" data-dropped={!l.carried[f]}>
                        {chipText(req, f)}
                      </span>
                    ))}
                    {dropped.length > 0 && <span className="j-noslot">{t(UI.journeyNoSlot)}</span>}
                  </span>
                  <code className="j-code" tabIndex={0}>
                    {l.wire.code}
                  </code>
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
            setStep(still ? LAST : 0);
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
          disabled={step === LAST}
          onClick={() => {
            setPlaying(false);
            setStep((s) => Math.min(LAST, s + 1));
          }}
        >
          {t(UI.journeyNext)}
        </button>
        <span className="journey-beat">
          {fill(t(UI.journeyBeat), step + 1, PHASES.length)} {t(JOURNEY_PHASE[phase])}
        </span>
      </div>

      {/* State is exposed as attributes so tests assert what is claimed, not its wording.
          Screen readers hear it through the live region outside the stage. */}
      <p
        className="journey-summary"
        data-split={split.state === 'split'}
        data-state={split.state}
        data-answered={split.state === 'agree' ? split.count : undefined}
        data-scope={scope}
        data-total={total}
        data-failed={failed.map((l) => l.meta.id).join(' ')}
        data-blames-hour={blamesHour}
        aria-hidden="true"
      >
        {said}
      </p>
    </div>
  );
}
