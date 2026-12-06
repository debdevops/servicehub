import type { ReactNode } from 'react'
import { Navigate, useLocation, useParams } from 'react-router-dom'
import { legacyTarget } from './nav/legacyTarget'

/** The first screen, or the page an old bookmark of it now means. A bookmark must never 404 (I1). */
export function FirstScreen({ home }: { home: ReactNode }) {
  const { search } = useLocation()
  const target = legacyTarget(search)
  return target ? <Navigate to={target} replace /> : home
}

/** `/next/…` was this layout's address until the cutover; the same page is now one level up. */
export function FromNext() {
  const rest = useParams()['*'] ?? ''
  const { search } = useLocation()
  return <Navigate to={`/${rest}${search}`} replace />
}
