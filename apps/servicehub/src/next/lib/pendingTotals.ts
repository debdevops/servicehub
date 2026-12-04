import type { PendingWorkPage } from '../../lib/api/pendingWork'

/**
 * How many are really waiting, when the list itself is capped (500 per response). The server counts every item of each kind
 * (`approvals`, `handOffs`); this never infers them from what was cut off, because stopped rules and hand-offs can fill the page too
 * (PR #208 review). A page header that printed the list's length said "500" while 545 waited (2026-12-04).
 * Without those fields (an older server) only what is on the page is counted.
 */
export function pendingTotals(page: PendingWorkPage): { approvals: number; needsAPerson: number; handOffs: number; capped: boolean } {
  const approvals = page.approvals ?? page.items.filter((i) => i.kind === 'approval').length
  const handOffs = page.handOffs ?? page.items.filter((i) => i.kind === 'unresolved').length
  return { approvals, handOffs, needsAPerson: approvals + handOffs, capped: page.total > page.items.length }
}
