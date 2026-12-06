import { NEXT_HOME, nextEntry, nextHref } from './navigation'

const clouds = ['azure', 'aws', 'gcp']

/** A tool page's address for one cloud (or all clouds). */
export const toolHref = (id: string, cloud = 'all') => nextHref(nextEntry(id), { cloud })

/**
 * Where an old address on the first screen went. Old addresses kept their tabs and panels in the query of `/` (`/?tab=dlq&provider=aws`,
 * `/?panel=rules`); each is a page now. Null when the query names none of them: then this is simply the first screen.
 */
export function legacyTarget(search: string): string | null {
  const query = new URLSearchParams(search)
  const provider = query.get('provider')?.toLowerCase() ?? ''
  const cloud = clouds.includes(provider) ? provider : 'all'
  const tab = query.get('tab')
  if (tab === 'dlq') return cloud === 'all' ? NEXT_HOME : nextHref(nextEntry('home'), { cloud })
  if (tab === 'active') return toolHref('active', cloud)
  if (tab === 'replayed') return toolHref('replays', cloud)
  const panel = query.get('panel')
  if (panel === 'rules') return toolHref('rules', cloud)
  if (panel === 'approvals') return toolHref('approvals', cloud)
  return null
}
