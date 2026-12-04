import { nextOverlayCompanions } from '../overlays/registry'

/**
 * The address that opens an overlay ON this page: the page's own query (its tab, filters, search) is kept, and only the overlay keys
 * are replaced. Building it from the path alone dropped `?tab=dead-letters`, so Replay → Done left a person on Overview instead of the
 * list they were working through (2026-12-04). Closing already keeps the page's keys (OverlayHost); opening now does too.
 */
export function overlayHref(pathname: string, search: string, overlayQuery: string): string {
  const next = new URLSearchParams(search)
  for (const key of ['dialog', 'panel', ...nextOverlayCompanions]) next.delete(key)
  new URLSearchParams(overlayQuery).forEach((value, key) => next.append(key, value))
  return `${pathname}?${next.toString()}`
}
