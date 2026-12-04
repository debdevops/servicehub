import type { LookSummary } from '../../hooks/useDeadLetters'

/**
 * What one press of Look now found, in one or two sentences. A look reads a bounded batch per queue, so a queue it could not read to the end
 * (`unconfirmed`) is said out loud: "Looked: 100 new." alone read as "that is all of them" while more were waiting.
 */
export function lookResultText(r: LookSummary): string {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
  if (r.failed > 0) {
    return `${plural(r.failed, 'connection', 'connections')} could not be read${r.reasons.length ? `: ${r.reasons.join(' ')}` : '.'}`
  }
  const parts = [`Looked: ${r.newMessages} new.`]
  if (r.resolved > 0) parts.push(`${r.resolved} no longer there.`)
  if (r.unconfirmed > 0) parts.push(`${plural(r.unconfirmed, 'queue was', 'queues were')} not read to the end, so more may be waiting: press Look now again.`)
  return parts.join(' ')
}
