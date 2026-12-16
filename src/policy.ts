export class Blocked extends Error {}

export function requireThat(condition: unknown, message = 'That action is unavailable at this step.'): asserts condition {
  if (!condition) throw new Blocked(message)
}

export function line(value: unknown, limit: number) {
  requireThat(typeof value === 'string' && value.trim() && value.length <= limit &&
    !/[\x00-\x1f\x7f]/.test(value), 'Enter a short, single line of text.')
  return value.trim()
}

export const hour = 3600000

// Leave headroom at issuance for up to two minutes of clock disagreement.
// Receivers still enforce the original exclusive deadline and one-hour cap.
export const visitWindow = hour - 120_000
export type Scope = {
  owner: string, operation: string, task: string, recipient: string,
  purpose: string, channel: string, payload: string
}
export type Grant = Scope & { approved: boolean, expires: number, revoked?: boolean }

// Grants are issued by authenticated owner actions, never deserialized from a peer.
export function authorize(grant: Grant | undefined, expected: Scope, now: number) {
  requireThat(grant?.approved === true && !grant.revoked &&
    Number.isFinite(grant.expires) && now < grant.expires &&
    (Object.keys(expected) as (keyof Scope)[]).every(k => grant[k] === expected[k]),
    'Approval is missing, changed, withdrawn or expired. Review the request again.')
}
