import { lazy, Suspense } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import { RouteError } from '../components/RouteError'
import { NotFoundPage } from '../pages/NotFoundPage'
import { FirstScreen, FromNext } from './legacyRedirects'
import { toolHref as tool } from './nav/legacyTarget'
import { NEXT_HOME, nextEntry, nextPages, type NextPage } from './nav/navigation'
import { NextPlaceholderPage } from './pages/NextPlaceholderPage'

// Each built page is its own chunk, as is usual.
// The shell (and the 52 kB of explanations it carries) loads with the first /next screen, not with the core loop: the initial chunk has a budget.
const NextLayout = lazy(() => import('./layouts/NextLayout').then((m) => ({ default: m.NextLayout })))
const CoveragePage = lazy(() => import('./pages/CoveragePage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const AllCloudsPage = lazy(() => import('./pages/AllCloudsPage'))
const ComponentListPage = lazy(() => import('./pages/ComponentListPage'))
const ComponentDetailPage = lazy(() => import('./pages/ComponentDetailPage'))
const AttentionPage = lazy(() => import('./pages/AttentionPage'))
const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage'))
const ActivePage = lazy(() => import('./pages/ActivePage'))
const ReplaysPage = lazy(() => import('./pages/ReplaysPage'))
const RulesPage = lazy(() => import('./pages/RulesPage'))
const SignaturesPage = lazy(() => import('./pages/SignaturesPage'))
const LedgerPage = lazy(() => import('./pages/LedgerPage'))
const AgentsPage = lazy(() => import('./pages/AgentsPage'))
const ConfigurationPage = lazy(() => import('./pages/ConfigurationPage'))
const ConnectionsPage = lazy(() => import('./pages/ConnectionsPage'))

const loading = <p role="status" className="px-6 py-6 text-sm">Loading…</p>

/**
 * The page for an entry. As each unit builds a screen, ONE line is added here (a lazy import above and a case below) and the
 * entry's `built` flag is set — nothing else about routing changes. That is the whole procedure for "add a screen".
 */
function pageFor(entry: NextPage) {
  switch (entry.id) {
    case 'coverage':
      return <Suspense fallback={loading}><CoveragePage /></Suspense>
    case 'home-all':
      return <Suspense fallback={loading}><AllCloudsPage /></Suspense>
    case 'home':
      return <Suspense fallback={loading}><HomePage /></Suspense>
    case 'component-list':
      return <Suspense fallback={loading}><ComponentListPage /></Suspense>
    case 'component-detail':
      return <Suspense fallback={loading}><ComponentDetailPage /></Suspense>
    case 'attention':
      return <Suspense fallback={loading}><AttentionPage /></Suspense>
    case 'approvals':
      return <Suspense fallback={loading}><ApprovalsPage /></Suspense>
    case 'active':
      return <Suspense fallback={loading}><ActivePage /></Suspense>
    case 'replays':
      return <Suspense fallback={loading}><ReplaysPage /></Suspense>
    case 'rules':
      return <Suspense fallback={loading}><RulesPage /></Suspense>
    case 'signatures':
      return <Suspense fallback={loading}><SignaturesPage /></Suspense>
    case 'ledger':
      return <Suspense fallback={loading}><LedgerPage /></Suspense>
    case 'agents':
      return <Suspense fallback={loading}><AgentsPage /></Suspense>
    case 'connections':
      return <Suspense fallback={loading}><ConnectionsPage /></Suspense>
    case 'configuration':
      return <Suspense fallback={loading}><ConfigurationPage /></Suspense>
    default:
      return <NextPlaceholderPage entry={entry} />
  }
}

/**
 * The route table, derived from the navigation array and mounted at the root. Nothing is listed twice;
 * `tests/web/unit/next/navigation.test.ts` asserts the two stay in step.
 *
 * The fixed paths below it are old addresses, kept as redirects (ids start `legacy:`). A fixed path outranks `:cloud`, so none
 * of them can be taken for a cloud.
 */
export const nextRoute: RouteObject = {
  path: NEXT_HOME,
  element: <Suspense fallback={loading}><NextLayout /></Suspense>,
  errorElement: <RouteError />,
  children: [
    ...nextPages.map((entry) => ({
      ...(entry.path === '' ? { index: true as const, element: <FirstScreen home={pageFor(nextEntry('home-all') as NextPage)} /> } : { path: entry.path, element: pageFor(entry) }),
    })),
    { id: 'legacy:advanced', path: 'advanced', element: <Navigate to={NEXT_HOME} replace /> },
    { id: 'legacy:advanced/ledger', path: 'advanced/ledger', element: <Navigate to={tool('ledger')} replace /> },
    { id: 'legacy:advanced/signatures', path: 'advanced/signatures', element: <Navigate to={tool('signatures')} replace /> },
    { id: 'legacy:advanced/agents', path: 'advanced/agents', element: <Navigate to={tool('agents')} replace /> },
    { id: 'legacy:fleet', path: 'fleet', element: <Navigate to={NEXT_HOME} replace /> },
    { id: 'legacy:next', path: 'next', element: <Navigate to={NEXT_HOME} replace /> },
    { id: 'legacy:next/*', path: 'next/*', element: <FromNext /> },
    { path: '*', element: <NotFoundPage /> },
  ],
}
