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
  // On AWS and Google a look reads a sample, so the server counts every queue it read as unconfirmed, even an empty one: "not read to the
  // end … press Look now again" then followed every look there and never went away. Said as what it is; the old words stay for a read that failed part way.
  if (r.sampled > 0) parts.push(`${plural(r.sampled, 'queue was', 'queues were')} read as a sample (this cloud hands back part of a queue at a time), so more may be waiting; another look reads more.`)
  const notRead = r.unconfirmed - r.sampled
  if (notRead > 0) parts.push(`${plural(notRead, 'queue was', 'queues were')} not read to the end, so more may be waiting: press Look now again.`)
  return parts.join(' ')
}
