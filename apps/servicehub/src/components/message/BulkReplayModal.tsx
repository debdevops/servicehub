import { useEffect, useRef, useState } from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { formatAgo, formatBytes } from '../../lib/format'
import { Collapsible } from '../ui/Collapsible'
import { Check, CircleStop, Eye, Play, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { OverlayBodyProps } from '../overlays/registry'
import { cancelBulk, fetchBulk, isEnded, previewBulk, startBulk, startBulkPurge, type BulkPreview, type BulkProgress } from '../../lib/api/bulk'
import { useNamespaces } from '../../hooks/useNamespaces'
import { useProviderScope } from '../provider/providerScope'
import { fetchDeadLetter, fetchDeadLetters } from '../../lib/api/deadLetters'
import { providerLabel } from '../../lib/providers'
import { namespaceTag } from '../provider/scopeChoice'
import { BULK_LIMIT, bulkSelection } from '../../lib/bulkSelection'
import { deadLetterKeys } from '../../hooks/useDeadLetters'
import { replayKeys } from '../../hooks/useReplay'
import { Skeleton } from '../ui/Skeleton'
import { RetryLink } from '../ui/RetryLink'
import { usePagedList } from '../../hooks/usePagedList'
import { Pager } from '../ui/Pager'
import { sectionHelp } from '../../content/sections'

/** Preview · Run · Watch — the same three steps in both views, so a person always knows where they are. */
export function Steps({ at }: { at: 1 | 2 | 3 }) {
  const step = (n: number, label: string) => (
    <li key={n} className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${n < at ? 'bg-[#047857] text-white' : n === at ? 'bg-[var(--color-primary-600)] text-white' : 'bg-[var(--color-surface-muted)] text-[var(--color-text-muted)]'}`}
      >
        {n < at ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <span className={`text-[13px] ${n === at ? 'font-semibold text-[var(--color-primary-700)]' : 'text-[var(--color-text-muted)]'}`}>{label}</span>
    </li>
  )
  return <ol aria-label="Steps" className="flex items-center gap-4">{[step(1, 'Preview'), step(2, 'Run'), step(3, 'Watch')]}</ol>
}

/** Looks a validation-type failure up in words: those usually fail again unless the sender was fixed. */
/** The API groups a message with no recorded reason as "Unknown"; the list says "No reason recorded", so the preview says the same. */
const reasonLabel = (reason: string) => (reason === 'Unknown' ? 'No reason recorded' : reason)
const looksLikeValidation = (reason: string) => /valid|schema|format|malformed|missing/i.test(reason)

/**
 * Bulk Replay (`?modal=bulk-replay`): the preview, then the run, without leaving the page. There is no way to reach the run
 * without the preview — starting needs the stored preview's id, and only this modal makes one. Closing it does NOT stop
 * a running job: the run is the server's, and progress reappears from `?job=`.
 */
export default function BulkReplayModal({ close }: Pick<OverlayBodyProps, 'close'> & Partial<Pick<OverlayBodyProps, 'entry'>>) {
  const [params, setParams] = useSearchParams()
  const jobId = params.get('job')
  return jobId ? <Running id={jobId} close={close} /> : <Preview close={close} onStarted={(id) => setParams((c) => { const n = new URLSearchParams(c); n.set('job', id); return n }, { replace: true })} />
}

function Preview({ close, onStarted }: { close: () => void; onStarted: (id: string) => void }) {
  const [state, setState] = useState<{ preview: BulkPreview; ids: number[] } | { error: string } | { empty: true } | null>(null)
  const [purging, setPurging] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const ran = useRef(false)

  const load = async () => {
    const selection = bulkSelection.get()
    if (!selection) return setState({ empty: true })
    try {
      let ids: number[]
      if ('ids' in selection) ids = [...selection.ids]
      else {
        ids = []
        const pages = Math.ceil(Math.min(selection.total, BULK_LIMIT) / 100)
        for (let page = 1; page <= pages; page++) ids.push(...(await fetchDeadLetters({ ...selection.query, page })).items.map((m) => m.id))
      }
      if (ids.length === 0) return setState({ empty: true })
      const capped = ids.slice(0, BULK_LIMIT)
      setState({ preview: await previewBulk(capped), ids: capped })
    } catch {
      setState({ error: 'ServiceHub couldn’t work out what this would do, so nothing was sent.' })
    }
  }

  useEffect(() => {
    if (ran.current) return
    ran.current = true
    void load()
  }, [])

  const start = async (preview: BulkPreview, sampleOnly: boolean) => {
    setStarting(true)
    setStartError(null)
    try {
      onStarted((await startBulk(preview.previewId, sampleOnly)).id)
    } catch {
      setStartError('This preview can no longer be started — make a new one. Nothing was sent.')
      setStarting(false)
    }
  }

  if (state === null) return <p role="status" className="text-sm text-[var(--color-text-muted)]">Working out what replaying these would do…</p>
  if ('empty' in state) {
    return <p className="text-sm text-[var(--color-text-muted)]">Choose some dead letters in the table first, then Replay selected. <button type="button" onClick={close} className="font-medium text-[var(--color-primary-700)] hover:underline">Close</button></p>
  }
  if ('error' in state) {
    return (
      <p role="alert" className="text-sm text-[var(--color-error)]">
        {state.error} <RetryLink onRetry={() => { setState(null); void load() }} />
      </p>
    )
  }

  if (purging) return <PurgeInstead ids={state.ids} onBack={() => setPurging(false)} onStarted={onStarted} />

  const p = state.preview
  const sampleAdvised = p.willReplay > 1 && p.groups.length > 0 && p.groups.filter((g) => g.willReplay > 0).every((g) => looksLikeValidation(g.reason))

  const replayButton = (
    <button
      type="button"
      disabled={p.willReplay === 0 || starting}
      onClick={() => void start(p, false)}
      className="flex items-center gap-2 rounded-lg bg-[var(--color-primary-600)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
    >
      <Play className="h-4 w-4" aria-hidden="true" /> Replay {p.willReplay.toLocaleString()} {p.willReplay === 1 ? 'message' : 'messages'}
    </button>
  )

  return (
    <div className="space-y-5">
      <div className="sticky top-0 z-10 -mx-5 -mt-4 flex items-start gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3">
        <div>
          <h3 className="text-lg font-bold">{p.selected === 1 ? 'Replay 1 message' : `Bulk replay · ${p.selected.toLocaleString()} messages`}</h3>
          <div className="mt-2"><Steps at={1} /></div>
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide"><Eye className="h-3 w-3" aria-hidden="true" /> Preview — nothing has run yet</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 pt-1">
          <button type="button" onClick={close} className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold">Cancel</button>
          {replayButton}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Box value={p.selected} label="selected" tone="plain" />
        <Box value={p.willReplay} label="will be replayed" tone="green" />
        <Box value={p.heldBackCount} label="held back — stays in dead letters" tone="amber" />
      </div>

      <section aria-label="Grouped by how they failed">
        <Collapsible title="Grouped by how they failed" help={sectionHelp.bulk.grouped}>
        <ul className="divide-y divide-[var(--color-border)] rounded-xl border border-[var(--color-border)]">
          {p.groups.map((g) => (
            <li key={g.reason} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
              <span className="rounded-full bg-[var(--color-error-light)] px-2.5 py-0.5 text-[11px] font-bold text-[#b91c1c]">{reasonLabel(g.reason)}</span>
              <span className="text-[var(--color-text-muted)]">{g.willReplay} will be replayed{g.heldBack > 0 ? `, ${g.heldBack} held back` : ''}</span>
              <span className="tabular ml-auto font-bold">{g.selected}</span>
            </li>
          ))}
        </ul>
        </Collapsible>
      </section>

      {p.heldBack.length > 0 && (
        <section aria-label="Held back" className="max-h-56 space-y-2 overflow-y-auto" tabIndex={0}>
          {p.heldBack.map((h) => (
            <div key={h.dlqMessageId} className="flex items-start gap-2.5 rounded-xl border border-[#fde68a] bg-[var(--color-warning-light)] px-3.5 py-2.5 text-[13px] text-[#78350f]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" aria-hidden="true" />
              <span><b><MessageRef id={h.dlqMessageId} /> held back</b> — {h.remedy} <span className="font-mono text-[11px] opacity-70">{h.reasonCode}</span></span>
            </div>
          ))}
        </section>
      )}

      {sampleAdvised && (
        <p className="flex items-start gap-2.5 rounded-xl border border-[#fde68a] bg-[var(--color-warning-light)] px-3.5 py-2.5 text-[13px] text-[#78350f]">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" aria-hidden="true" />
          <span>
            These all failed on validation, and usually fail again unless the sender was fixed. <b>Replay one first?</b>{' '}
            <button type="button" disabled={starting} onClick={() => void start(p, true)} className="font-semibold text-[var(--color-primary-700)] hover:underline">Replay a sample of 1 ›</button>
          </span>
        </p>
      )}

      <SelectedMessages ids={state.ids} heldBack={p.heldBack.map((h) => h.dlqMessageId)} />

      <section aria-label="How it will run">
        <Collapsible title="How it will run" help={sectionHelp.bulk.run}>
        <div className="grid grid-cols-2 gap-3">
          <Info title="Pace">{p.perSecond} {p.perSecond === 1 ? 'message' : 'messages'} a second — gentle on your consumer.</Info>
          <Info title="Stops by itself if…">{p.stopAfterConsecutiveFailures} sends in a row aren’t accepted.</Info>
        </div>
        </Collapsible>
      </section>

      <section aria-label="After they are sent back" className="rounded-xl border border-[var(--color-primary-200)] bg-[var(--color-primary-50)] px-3.5 py-2.5">
        <Collapsible title="After they are sent back" defaultOpen={false} help={p.canProveDlqAbsence ? sectionHelp.bulk.after : sectionHelp.bulk.afterManual}>
          {p.canProveDlqAbsence
            ? <p className="text-[13px]">ServiceHub <b>watches</b> each one. Where the cloud can prove a message stayed fixed, each verified fix builds ServiceHub’s track record for that kind of failure, and later ones may not need a person. That is a suggestion, not a promise — nothing is approved for you.</p>
            : <p className="text-[13px]">ServiceHub <b>watches</b> each one and records what it finds. This cloud can’t confirm a replay fixed the problem, so each is marked <b>verification required</b> — never “fixed”.</p>}
        </Collapsible>
      </section>

      <PurgeOffer onChoose={() => setPurging(true)} />

      <footer className="sticky -bottom-4 z-10 -mx-5 -mb-4 flex flex-wrap items-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3">
        {/* Pinned with the buttons, so a refusal is seen where the click happened — not below the fold. */}
        {startError && <p role="alert" className="basis-full text-sm text-[var(--color-error)]">{startError}</p>}
        <span className="flex items-center gap-1.5 text-[13px] text-[var(--color-text-muted)]"><ShieldCheck className="h-4 w-4" aria-hidden="true" /> Each message is checked again as it is sent.</span>
        <button type="button" onClick={close} className="ml-auto rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold">Cancel</button>
        {replayButton}
      </footer>
    </div>
  )
}

/** What is about to be sent, and where to — one row per message, so a person can check before anything runs. */
function SelectedMessages({ ids, heldBack }: { ids: readonly number[]; heldBack: readonly number[] }) {
  const { items: pageIds, pager } = usePagedList(ids)
  const namespaces = useNamespaces().data ?? []
  const results = useQueries({ queries: pageIds.map((id) => ({ queryKey: ['dead-letter', id], queryFn: () => fetchDeadLetter(id), staleTime: 30_000 })) })
  const held = new Set(heldBack)
  const now = new Date()
  const loaded = results.flatMap((r, i) => (r.data?.item ? [{ id: pageIds[i], m: r.data.item }] : []))
  const pending = results.filter((r) => !r.data?.item)
  // One block per failure reason, in the order they first appear — so what is alike is read together.
  const groups = new Map<string, typeof loaded>()
  for (const row of loaded) {
    const key = row.m.deadLetterReason ?? 'Not recorded'
    groups.set(key, [...(groups.get(key) ?? []), row])
  }
  return (
    <section aria-label="Messages that will be replayed">
      <Collapsible title="Where each one goes" help={sectionHelp.bulk.where} summary={ids.length > pager.pageSize ? `${ids.length.toLocaleString()} messages, ${pager.pageSize} a page, grouped by failure reason` : 'grouped by failure reason'}>
        <div className="relative overflow-x-auto rounded-xl border border-[var(--color-border)]">
          <table className="w-full text-left text-[12.5px]">
            <caption className="sr-only">Selected messages, grouped by failure reason, and where each will be sent back</caption>
            <thead className="bg-[var(--color-surface-muted)] text-[11px] uppercase tracking-wide text-[var(--color-text-muted)]">
              <tr>
                <th scope="col" className="px-3 py-1.5">Message ID</th>
                <th scope="col" className="px-3 py-1.5">Sent back to</th>
                <th scope="col" className="px-3 py-1.5">Cloud · namespace</th>
                <th scope="col" className="px-3 py-1.5">Dead-lettered</th>
                <th scope="col" className="px-3 py-1.5 text-right">Tries</th>
                <th scope="col" className="px-3 py-1.5 text-right">Size</th>
              </tr>
            </thead>
            {[...groups].map(([reason, rows]) => (
              <tbody key={reason}>
                <tr className="border-t border-[var(--color-border)] bg-[var(--color-error-light)]">
                  <th scope="rowgroup" colSpan={6} className="px-3 py-1.5 text-left text-[12px]">
                    <span className="font-bold text-[#b91c1c]">{reasonLabel(reason)}</span>
                    <span className="ml-2 font-normal text-[#4b5563]">{rows.length} {rows.length === 1 ? 'message' : 'messages'}</span>
                  </th>
                </tr>
                {rows.map(({ id, m }) => {
                  const ns = namespaces.find((n) => n.id === m.namespaceId)
                  return (
                    <tr key={id} className="border-t border-[var(--color-border)] align-top">
                      <td className="px-3 py-1.5 font-mono text-[11.5px] [overflow-wrap:anywhere]">
                        {m.messageId}
                        {held.has(id) && <span className="ml-1.5 rounded-full bg-[var(--color-warning-light)] px-1.5 font-sans text-[10px] font-bold text-[#78350f]">held back</span>}
                      </td>
                      <td className="px-3 py-1.5">{m.topicName ?? m.entityName}</td>
                      <td className="whitespace-nowrap px-3 py-1.5">{ns ? `${providerLabel[ns.provider]} · ${namespaceTag(ns)}` : '—'}</td>
                      <td className="whitespace-nowrap px-3 py-1.5" title={m.detectedAtUtc}>{formatAgo(m.detectedAtUtc, now)}</td>
                      <td className="tabular px-3 py-1.5 text-right">{m.deliveryCount}</td>
                      <td className="tabular whitespace-nowrap px-3 py-1.5 text-right">{formatBytes(m.sizeInBytes)}</td>
                    </tr>
                  )
                })}
              </tbody>
            ))}
            {pending.length > 0 && (
              <tbody>
                <tr className="border-t border-[var(--color-border)]"><td colSpan={6} className="px-3 py-1.5 text-[var(--color-text-muted)]">{results.some((r) => r.isError) ? 'Some messages could not be read.' : `Reading ${pending.length} more…`}</td></tr>
              </tbody>
            )}
          </table>
        </div>
        <Pager {...pager} label="messages to replay" />
      </Collapsible>
    </section>
  )
}

/**
 * "Purge instead" (unit 6.15) — only where this cloud can delete one message. Elsewhere the offer is absent and says why (R4).
 */
function PurgeOffer({ onChoose }: { onChoose: () => void }) {
  const { selected } = useProviderScope()
  const here = (useNamespaces().data ?? []).filter((n) => !selected || n.provider === selected)
  if (here.length === 0) return null
  return here.some((n) => n.capabilities?.supportsPurge)
    ? <p className="text-[13px] text-[var(--color-text-muted)]">Not worth replaying? <button type="button" onClick={onChoose} className="font-semibold text-[#b91c1c] hover:underline">Purge instead…</button></p>
    : <p className="text-[13px] text-[var(--color-text-muted)]">Purge isn’t offered here: this cloud can’t delete one message on its own.</p>
}

function PurgeInstead({ ids, onBack, onStarted }: { ids: number[]; onBack: () => void; onStarted: (id: string) => void }) {
  const [reason, setReason] = useState('')
  const [preview, setPreview] = useState<BulkPreview | null>(null)
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const check = async () => {
    setBusy(true)
    setError(null)
    try {
      setPreview(await previewBulk(ids, { reason: reason.trim() }))
    } catch {
      setError('ServiceHub couldn’t work out what purging these would do, so nothing was deleted.')
    }
    setBusy(false)
  }
  const go = async () => {
    setBusy(true)
    setError(null)
    try {
      onStarted((await startBulkPurge(preview!.previewId, confirm.trim())).id)
    } catch {
      setError('This purge could not be started — make a new preview. Nothing was deleted.')
      setBusy(false)
    }
  }
  return (
    <div className="space-y-4">
      <h3 className="flex items-center gap-2 text-lg font-bold"><Trash2 className="h-5 w-5 text-[#dc2626]" aria-hidden="true" /> Purge {ids.length.toLocaleString()} {ids.length === 1 ? 'message' : 'messages'} instead</h3>
      <SelectedMessages ids={ids} heldBack={[]} />
      <p className="text-sm">Purging deletes them from the dead-letter queue <b>for good</b>. Each one goes through the same checks as a replay and is recorded in Replayed, with your reason.</p>
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">Why?</span>
        <input value={reason} onChange={(e) => { setReason(e.target.value); setPreview(null) }} placeholder="Recorded with your name on every one" className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2" />
      </label>
      {!preview && <button type="button" disabled={!reason.trim() || busy} onClick={() => void check()} className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold disabled:opacity-50">{busy ? 'Checking…' : 'Check what would be purged'}</button>}
      {preview && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Box value={preview.willReplay} label="will be deleted for good" tone="amber" />
            <Box value={preview.heldBackCount} label="held back — stays in dead letters" tone="plain" />
          </div>
          {preview.heldBack.slice(0, 5).map((h) => <p key={h.dlqMessageId} className="text-[13px] text-[var(--color-text-muted)]"><MessageRef id={h.dlqMessageId} />: {h.remedy}</p>)}
          {preview.willReplay > 0 && (
            <label className="block text-sm">
              <span className="mb-1 block font-semibold">Type PURGE to confirm</span>
              <input value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Type PURGE to confirm" className="w-full rounded-lg border border-[var(--color-border)] px-3 py-2 font-mono" />
            </label>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-[var(--color-error)]">{error}</p>}
      <footer className="flex items-center gap-3 border-t border-[var(--color-border)] pt-4">
        <button type="button" onClick={onBack} className="rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold">Back to replay</button>
        <button type="button" disabled={!preview || preview.willReplay === 0 || confirm.trim() !== 'PURGE' || busy} onClick={() => void go()}
          className="ml-auto flex items-center gap-2 rounded-lg bg-[#dc2626] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          <Trash2 className="h-4 w-4" aria-hidden="true" /> Purge {(preview?.willReplay ?? 0).toLocaleString()}
        </button>
      </footer>
    </div>
  )
}

function Running({ id, close }: { id: string; close: () => void }) {
  const client = useQueryClient()
  const { data, isError } = useQuery({
    queryKey: ['bulk', id],
    queryFn: () => fetchBulk(id),
    refetchInterval: (q) => (q.state.data && isEnded(q.state.data.status) ? false : 1000),
  })

  const ended = data ? isEnded(data.status) : false
  useEffect(() => {
    if (ended) {
      bulkSelection.finished()
      void client.invalidateQueries({ queryKey: deadLetterKeys.all })
      void client.invalidateQueries({ queryKey: replayKeys.all })
      // The Auto Replay page counts what each rule replayed: refresh it too, so it never shows the page from before the run.
      void client.invalidateQueries({ queryKey: ['rules'] })
      void client.invalidateQueries({ queryKey: ['rule-activity'] })
    }
  }, [ended, client])

  if (isError) return <p role="alert" className="text-sm text-[var(--color-error)]">ServiceHub couldn’t read this bulk replay just now. It keeps running; close this and look in Replayed.</p>
  if (!data) return <Skeleton label="Reading progress…" rows={3} />
  return <Progress p={data} close={close} />
}

export function Progress({ p, close, onStop, onMinimize }: { p: BulkProgress; close: () => void; onStop?: () => void; onMinimize?: () => void }) {
  const [stopping, setStopping] = useState(false)
  const target = p.sampleOnly ? Math.min(1, p.willReplay) : p.willReplay
  const done = p.sent + p.failed + p.unknown
  const pct = target === 0 ? 0 : Math.min(100, Math.round((done / target) * 100))
  const ended = isEnded(p.status)
  const what = p.kind === 'purge' ? 'purge' : 'replay'
  const heading = ended
    ? p.status === 'completed' ? (p.sent === 0 && p.failed + p.unknown > 0 ? `Bulk ${what} failed — nothing was sent back` : p.failed + p.unknown > 0 ? `Bulk ${what} finished with problems` : `Bulk ${what} finished`) : p.status === 'cancelled' ? `Bulk ${what} stopped` : `Bulk ${what} stopped itself`
    : `${what === 'purge' ? 'Purging' : 'Replaying'} ${target.toLocaleString()} ${target === 1 ? 'message' : 'messages'}`

  // A progress bar is not announced as it moves. Say the verdict when it ends, and the count at each quarter while it runs —
  // never every tick, which would talk over whoever is reading.
  const spoken = ended ? heading : `${Math.floor(pct / 25) * 25}% of ${target.toLocaleString()} ${target === 1 ? 'message' : 'messages'} tried`

  return (
    <div className="space-y-5">
      <p role="status" className="sr-only">{spoken}</p>
      <div>
        <h3 className="text-lg font-bold">{heading}</h3>
        <div className="mt-2"><Steps at={ended ? 3 : 2} /></div>
      </div>

      <div>
        <div className="flex items-baseline justify-between text-sm">
          <b>{done.toLocaleString()} of {target.toLocaleString()} tried</b>
          {!ended && <span className="text-[var(--color-text-muted)]">{p.remaining.toLocaleString()} to go</span>}
        </div>
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[var(--color-surface-muted)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Bulk replay progress">
          <div className={`h-full rounded-full transition-all ${p.failed + p.unknown > 0 && p.sent === 0 ? 'bg-[var(--color-error)]' : 'bg-[var(--color-primary-600)]'}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="space-y-2 text-sm">
        <Row ok={p.sent > 0 || p.failed + p.unknown === 0}>{p.sent.toLocaleString()} {p.kind === 'purge' ? 'deleted by the cloud' : 'accepted by the cloud'}</Row>
        <Row ok={p.failed === 0}>{p.failed.toLocaleString()} failed to send</Row>
        {p.unknown > 0 && <Row ok={false}>{p.unknown.toLocaleString()} unknown — ServiceHub lost contact; check the queue before trying again</Row>}
        {p.heldBack > 0 && <Row ok>{p.heldBack.toLocaleString()} held back — stayed in dead letters</Row>}
      </ul>

      {p.problems && p.problems.length > 0 && (
        <section aria-label="Why some did not go" className="space-y-1.5">
          <h4 className="text-[11px] font-bold uppercase tracking-[0.6px] text-[var(--color-text-muted)]">Why some did not go · {p.problems.length.toLocaleString()}</h4>
          {/* Hundreds can fail at once: they scroll here, so the verdict and the buttons below never get pushed out of reach. */}
          <div className="max-h-56 overflow-auto rounded-xl border border-[#fecaca]" tabIndex={0} role="region" aria-label="Messages that did not go">
            <table className="w-full text-left text-[12.5px]">
              <thead className="sticky top-0 bg-[var(--color-error-light)] text-[11px] uppercase tracking-wide text-[#7f1d1d]">
                <tr>
                  <th scope="col" className="px-3 py-1.5">Message</th>
                  <th scope="col" className="px-3 py-1.5">Sent back to</th>
                  <th scope="col" className="px-3 py-1.5">Why</th>
                </tr>
              </thead>
              <tbody>
                {p.problems.map((x) => (
                  <tr key={x.dlqMessageId} className="border-t border-[#fecaca] align-top">
                    <td className="px-3 py-1.5"><MessageRef id={x.dlqMessageId} bare /></td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-[var(--color-text-muted)]">{x.entityName}</td>
                    <td className="px-3 py-1.5">{x.why}{x.reasonCode && <span className="ml-1 font-mono text-[11px] opacity-70">{x.reasonCode}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {p.endedReason && <p className="rounded-xl border border-[#fde68a] bg-[var(--color-warning-light)] px-3.5 py-2.5 text-[13px] text-[#78350f]">{p.endedReason}</p>}

      {ended && (
        <p className="flex items-start gap-2.5 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-3.5 py-2.5 text-[13px]">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#047857]" aria-hidden="true" />
          <span><b>{p.sent.toLocaleString()} {p.kind === 'purge' ? 'deleted' : 'replayed'}</b> and sent to cloud — open <b>Replay history</b> to see the results. {p.kind === 'purge' ? '' : 'Sent back is not the same as fixed: each one is now watched, and any that fail again show as Came back.'}</span>
        </p>
      )}

      {!ended && (
        <p className="flex items-start gap-2.5 rounded-xl border border-[var(--color-primary-200)] bg-[var(--color-primary-50)] px-3.5 py-2.5 text-[13px]">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary-700)]" aria-hidden="true" />
          <span>Close this whenever you like. Progress and the final verdict appear in <b>Replay history</b>.</span>
        </p>
      )}

      <footer className="sticky -bottom-4 z-10 -mx-5 -mb-4 flex items-center gap-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3">
        {!ended && (
          <button
            type="button"
            disabled={stopping || p.status !== 'running'}
            onClick={() => { setStopping(true); if (onStop) onStop(); else void cancelBulk(p.id) }}
            className="flex items-center gap-2 rounded-lg border border-[#fecaca] px-4 py-2 text-sm font-semibold text-[#b91c1c] disabled:opacity-50"
          >
            <CircleStop className="h-4 w-4" aria-hidden="true" /> {stopping ? 'Stopping…' : 'Stop now'}
          </button>
        )}
        {onMinimize && !ended && <button type="button" onClick={onMinimize} className="ml-auto rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold">Minimize</button>}
        <button type="button" onClick={close} className={`${onMinimize && !ended ? '' : 'ml-auto '}rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold`}>Close</button>
      </footer>
    </div>
  )
}

export function Box({ value, label, tone }: { value: number; label: string; tone: 'plain' | 'green' | 'amber' }) {
  const cls = tone === 'green' ? 'border-[#a7f3d0] bg-[#ecfdf5]' : tone === 'amber' ? 'border-[#fde68a] bg-[#fffbeb]' : 'border-[var(--color-border)]'
  return (
    <div className={`rounded-xl border px-3.5 py-3 ${cls}`}>
      <div className="tabular text-2xl font-extrabold leading-none">{value.toLocaleString()}</div>
      <div className="mt-1 text-[12.5px] text-[var(--color-text-muted)]">{label}</div>
    </div>
  )
}

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] px-3.5 py-3">
      <div className="text-sm font-bold">{title}</div>
      <div className="mt-1 text-[13px] text-[var(--color-text-muted)]">{children}</div>
    </div>
  )
}

function Row({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5">
      <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full ${ok ? 'bg-[var(--color-success-light)] text-[#047857]' : 'bg-[var(--color-warning-light)] text-[#92400e]'}`}>
        {ok ? <Check className="h-3 w-3" /> : <TriangleAlert className="h-3 w-3" />}
      </span>
      {children}
    </li>
  )
}

/** A message named by its own ID, the one it carries in the cloud — never only ServiceHub's internal number. */
function MessageRef({ id, bare = false }: { id: number; bare?: boolean }) {
  const { data } = useQuery({ queryKey: ['dead-letter', id], queryFn: () => fetchDeadLetter(id), staleTime: 30_000, retry: false })
  if (bare) return <span className="font-mono text-[11.5px] [overflow-wrap:anywhere]">{data?.item ? data.item.messageId : `#${id}`}</span>
  return <span>{data?.item ? <>Message <span className="font-mono text-[12px] [overflow-wrap:anywhere]">{data.item.messageId}</span> <span className="font-normal text-[var(--color-text-muted)]">({data.item.topicName ?? data.item.entityName})</span></> : <>Message #{id}</>}</span>
}
