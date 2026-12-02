import type { PolicyEngine } from './engine';
import type { AccessRequest } from './scenario';

/** The four things a person means by "this request". */
export const REQUEST_FIELDS = ['subject', 'action', 'resource', 'hour'] as const;
export type RequestField = (typeof REQUEST_FIELDS)[number];

const vary = (req: AccessRequest, field: RequestField): AccessRequest => {
  switch (field) {
    case 'hour':
      return { ...req, context: { ...req.context, hour: (req.context.hour + 12) % 24 } };
    default:
      return { ...req, [field]: `${req[field]}~` };
  }
};

/**
 * Whether a field of the request reaches the engine at all.
 *
 * Measured, not declared: the field is changed and the payload the evaluator would
 * hand over is compared. A field whose change leaves the payload untouched cannot
 * affect the decision, whatever the engine's policy says.
 */
export function reaches(engine: PolicyEngine, req: AccessRequest, field: RequestField): boolean {
  const a = JSON.stringify(engine.wire(req).payload);
  const b = JSON.stringify(engine.wire(vary(req, field)).payload);
  return a !== b;
}
