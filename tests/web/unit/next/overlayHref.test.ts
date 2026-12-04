import { describe, expect, it } from 'vitest'
import { overlayHref } from '@/next/lib/overlayHref'

describe('opening an overlay keeps the page it opens on', () => {
  it('keeps the tab and filters, and replaces only the overlay keys', () => {
    // 2026-12-04, live on Azure: Message → Replay… dropped ?tab=dead-letters, so Done left the person on Overview.
    const href = overlayHref('/azure/c/service-bus/ns1', '?tab=dead-letters&reason=Timeout&dialog=message&id=2708', 'dialog=replay&id=2708')
    const q = new URL(href, 'http://x').searchParams
    expect(q.get('tab')).toBe('dead-letters')
    expect(q.get('reason')).toBe('Timeout')
    expect(q.getAll('dialog')).toEqual(['replay'])
    expect(q.getAll('id')).toEqual(['2708'])
  })

  it('drops a panel and another overlay’s companions', () => {
    const q = new URL(overlayHref('/aws/ledger', '?panel=help&entries=a,b&window=24h', 'dialog=message&id=5'), 'http://x').searchParams
    expect(q.get('panel')).toBeNull()
    expect(q.get('entries')).toBeNull()
    expect(q.get('window')).toBe('24h')
  })
})

describe('every list that opens an overlay keeps its own query', () => {
  it('a key the overlay names replaces the page’s own, never appearing twice', () => {
    const q = new URL(overlayHref('/aws/c/sqs/ns1', '?tab=dead-letters&reason=Timeout&page=3', 'tab=dead-letters&dialog=message&id=9'), 'http://x').searchParams
    expect(q.getAll('tab')).toEqual(['dead-letters'])
    expect(q.get('reason')).toBe('Timeout')
    expect(q.get('page')).toBe('3')
  })

  it('no page filter shares a key with an overlay, so opening or closing one cannot wipe it', async () => {
    const { nextOverlayCompanions } = await import('@/next/overlays/registry')
    // Needs your attention filtered by `component` once lost the filter on every Review (component is Redrive's key).
    for (const filter of ['componentKey', 'family', 'age', 'type', 'reason', 'entity', 'status', 'q', 'page', 'window', 'ending', 'tab']) {
      expect(nextOverlayCompanions).not.toContain(filter)
    }
  })
})
