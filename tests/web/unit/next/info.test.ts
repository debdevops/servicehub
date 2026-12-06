import { describe, expect, it } from 'vitest'
// @ts-expect-error -- the app has no Node type definitions; vitest runs in Node
import { readdirSync, readFileSync, statSync } from 'node:fs'
// @ts-expect-error -- same
import { join } from 'node:path'
import { helpFor, labels } from '@/next/content/info'
import { abilities } from '@/next/lib/roles'

declare const __dirname: string
const SRC = join(__dirname, '../../../../apps/servicehub/src/next')
const files = (dir: string): string[] => (readdirSync(dir) as string[]).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith('.tsx') || f.endsWith('.ts') ? [join(dir, f)] : []))
const sources = files(SRC).map((f) => ({ f: f.replace(SRC, 'next'), text: readFileSync(f, 'utf8') as string }))

/** The label (and its context) of every literal `<Th>`, `<Th label>`, `<Info label>` and `<Labelled label>` in the shell. */
function used(): { f: string; label: string; context?: string }[] {
  const out: { f: string; label: string; context?: string }[] = []
  for (const { f, text } of sources) {
    // Attributes in any order: capture them whole, then read `context` out of them.
    for (const m of text.matchAll(/<Th\b((?:\s+[\w-]+(?:=(?:"[^"]*"|\{[^}]*\}))?)*)\s*>([^<{}]+)<\/Th>/g)) {
      if (/\blabel=/.test(m[1])) continue // counted by the `label=` matcher below
      out.push({ f, label: m[2].trim(), context: /\bcontext="([^"]+)"/.exec(m[1])?.[1] })
    }
    // A tile's title is drawn with its (i) under context "tile" (Tiles.tsx), so every literal title needs an entry too.
    for (const m of text.matchAll(/<Tile\b[^>]*?\btitle="([^"]+)"/g)) out.push({ f, label: m[1], context: 'tile' })
    for (const m of text.matchAll(/<(?:Tip|Labelled|Th)\b([^>]*?)\blabel="([^"]+)"([^>]*)>/g)) {
      const context = /context="([^"]+)"/.exec(m[1] + m[3])?.[1]
      out.push({ f, label: m[2], context })
    }
  }
  return out
}

describe('the (i) on everything', () => {
  it('has no raw column header: every <th> in the shell goes through Th (with an (i)) or ThHidden (no visible label)', () => {
    for (const { f, text } of sources) {
      if (f.endsWith('components/Tip.tsx')) continue
      const raw = [...text.matchAll(/<th\b[^>]*>/g)].filter((m) => !m[0].includes('scope="row"'))
      expect(raw.map((m) => m[0]), `${f} draws a column header without an (i): use <Th>`).toEqual([])
    }
  })

  it('has an (i) on every heading in the shell (a heading that is only for screen readers, or the placeholder, is exempt)', () => {
    const exempt = ['next/pages/NextPlaceholderPage.tsx', 'next/components/Tip.tsx']
    const bare: string[] = []
    for (const { f, text } of sources) {
      if (exempt.includes(f)) continue
      for (const m of text.matchAll(/<(h[123])\b([^>]*)>((?:(?!<\/\1>)[\s\S])*?)<\/\1>/g)) {
        if (/sr-only/.test(m[2])) continue
        if (!/<Tip\b|<Labelled\b/.test(m[3])) bare.push(`${f}: ${m[3].replace(/\s+/g, ' ').slice(0, 70)}`)
      }
    }
    expect(bare).toEqual([])
  })

  it('has an entry for every label a page draws', () => {
    const missing = used().filter((u) => !helpFor(u.label, u.context)).map((u) => `${u.f}: “${u.label}”${u.context ? ` (${u.context})` : ''}`)
    expect(missing).toEqual([])
  })

  it('explains every column of the role table (its labels are built, not typed)', () => {
    for (const a of abilities) expect(helpFor(a.label), a.label).toBeDefined()
  })

  it('writes each entry as an explanation: a title, and at least a sentence of text', () => {
    for (const [key, help] of Object.entries(labels)) {
      expect(help.title.trim().length, key).toBeGreaterThan(1)
      expect(help.text.trim().length, key).toBeGreaterThanOrEqual(25)
      expect(help.text.trim(), key).toMatch(/[.:?”)]$/)
    }
  })

  it('says a read-only connection cannot replay (the recovery gate denies Replay and Redrive without Send)', () => {
    const text = helpFor('Permissions')!.text
    expect(text).toMatch(/Read only:[^.]*cannot replay/i)
    expect(text).not.toMatch(/Read only:[^.]*\bcan (look and )?replay/i)
    expect(text).toMatch(/setting you chose|declared/i)
  })

  it('does not promise that Read + Send alone allows every action (component capability and the gate still decide)', () => {
    const text = helpFor('Permissions')!.text
    const readSend = /Read \+ Send:([^]*)$/.exec(text)?.[1] ?? ''
    expect(readSend, 'Permissions help must explain Read + Send').not.toBe('')
    expect(readSend).toMatch(/only where[^.]*component offers/i)
    expect(readSend).toMatch(/safety checks/i)
    expect(readSend).not.toMatch(/\bcan (also )?replay, redrive and send when you ask/i)
  })
})
