import type { Agent } from '../../lib/api/agents'
import { formatAgo } from '../../lib/format'

export const healthTone: Readonly<Record<Agent['health'], string>> = {
  healthy: 'bg-[var(--color-success-light)] text-[#047857]',
  degraded: 'bg-[var(--color-warning-light)] text-[#92400e]',
  failing: 'bg-[var(--color-error-light)] text-[#b91c1c]',
  paused: 'bg-[var(--color-warning-light)] text-[#92400e]',
  unknown: 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]',
}

export const healthWord: Readonly<Record<Agent['health'], string>> = {
  healthy: 'Healthy', degraded: 'Degraded', failing: 'Failing', paused: 'Paused — will not act', unknown: 'Not run yet',
}

/** "last: looked at 18 queues … · 20 s ago" — what its last cycle said, in its own words. */
export function lastLine(a: Agent, now: Date): string {
  if (a.isPaused) return 'paused — its cycles are skipped until someone resumes it on Home'
  if (!a.lastRunUtc) return 'has not finished a cycle since the server started'
  const when = formatAgo(a.lastRunUtc, now)
  if (a.lastFailure) return `last cycle failed: ${a.lastFailure} · ${when}`
  return `last: ${a.lastResult?.summary ?? 'ran'} · ${when}${a.late ? ' — late' : ''}`
}
