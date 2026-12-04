import type { PendingWorkPage } from '../../lib/api/pendingWork'

/**
 * How many are really waiting, when the list itself is capped (500 per response). Stopped agents, stopped rules and hand-offs sort
 * before approvals and always fit, so everything past the cap is an approval: `total` minus the other kinds on the page is exact.
 * A page header that printed the list's length said "500" while 545 waited (2026-12-04).
 */
export function pendingTotals(page: PendingWorkPage): { approvals: number; needsAPerson: number; handOffs: number; capped: boolean } {
  const onPage = page.items.length
  const approvalsOnPage = page.items.filter((i) => i.kind === 'approval').length
  const handOffs = page.items.filter((i) => i.kind === 'unresolved').length
  const approvals = approvalsOnPage + Math.max(0, page.total - onPage)
  return { approvals, handOffs, needsAPerson: approvals + handOffs, capped: page.total > onPage }
}
