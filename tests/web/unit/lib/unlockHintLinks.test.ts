import { matchRoutes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { hintFor, unlockHints, GATE_REASON_CODES } from '@/lib/unlockHints'
import { nextHelpAnswers } from '@/next/content/help'
import { nextOverlayBodies } from '@/next/overlays/registry'
import { nextRoute } from '@/next/router'

// Found live 2026-12-05: "Settings →" and "Connections →" added `?modal=` / `?panel=connections` over the open window and nothing happened.
describe('unlock hint links open a screen of this layout', () => {
  const links = [...GATE_REASON_CODES, 'SOMETHING_NEW'].flatMap((code) => {
    const go = (code === 'SOMETHING_NEW' ? hintFor(code) : unlockHints[code as (typeof GATE_REASON_CODES)[number]]).go
    return go ? [[code, go.href] as const] : []
  })

  it.each(links)('%s → %s', (_code, href) => {
    expect(href.startsWith('/'), 'a whole address: a bare query is added over the open window and may open nothing').toBe(true)
    const url = new URL(href, 'http://x')
    const matched = matchRoutes([nextRoute], url.pathname)
    expect(matched).not.toBeNull()
    const leaf = matched![matched!.length - 1]
    expect(leaf.route.id ?? '', 'an old address that only redirects, dropping its filter').not.toMatch(/^legacy:/)
    expect(leaf.route.path ?? '').not.toBe('*')
    expect(url.searchParams.has('modal')).toBe(false)
    const panel = url.searchParams.get('panel')
    if (panel) expect(Object.keys(nextOverlayBodies)).toContain(panel)
    const topic = url.searchParams.get('topic')
    if (topic) expect(nextHelpAnswers.map((a) => a.id)).toContain(topic)
  })
})
