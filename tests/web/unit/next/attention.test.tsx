import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as agentsApi from '@/lib/api/agents'
import * as componentsApi from '@/lib/api/components'
import * as coverageApi from '@/lib/api/coverage'
import * as identityApi from '@/lib/api/identity'
import * as pendingApi from '@/lib/api/pendingWork'
import * as settingsApi from '@/lib/api/settings'
import { nextRoute } from '@/next/router'
import { expectNoAxeViolations } from '@tests/support/axe'
import { agent, approval, component, coverageRows, handOff, me, page } from './homeData'

vi.mock('@/lib/api/coverage', async (o) => ({ ...(await o<typeof coverageApi>()), fetchCoverage: vi.fn() }))
vi.mock('@/lib/api/components', async (o) => ({ ...(await o<typeof componentsApi>()), fetchComponents: vi.fn() }))
vi.mock('@/lib/api/identity', async (o) => ({ ...(await o<typeof identityApi>()), fetchMe: vi.fn() }))
vi.mock('@/lib/api/agents', async (o) => ({ ...(await o<typeof agentsApi>()), fetchAgents: vi.fn() }))
vi.mock('@/lib/api/settings', async (o) => ({ ...(await o<typeof settingsApi>()), fetchEmergencyStop: vi.fn() }))
vi.mock('@/lib/api/pendingWork', async (o) => ({ ...(await o<typeof pendingApi>()), fetchPendingWork: vi.fn() }))

function open(url: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter([nextRoute], { initialEntries: [url] })
  return { router, ...render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>) }
}
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString()

describe('Needs your attention (unit E1)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(coverageApi.fetchCoverage).mockResolvedValue({ rows: coverageRows })
    vi.mocked(componentsApi.fetchComponents).mockResolvedValue({ components: [component()], generatedAtUtc: new Date().toISOString() })
    vi.mocked(identityApi.fetchMe).mockResolvedValue(me())
    vi.mocked(agentsApi.fetchAgents).mockResolvedValue([agent()])
    vi.mocked(settingsApi.fetchEmergencyStop).mockResolvedValue({ active: false, by: null, at: null, reason: null })
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue(page([
      approval({ id: 'a1', entryId: 'a1', dlqMessageId: 41, since: hoursAgo(3) }),
      approval({ id: 'a2', entryId: 'a2', dlqMessageId: 43, componentKey: 'storage-queues', since: hoursAgo(30) }),
      handOff({ id: 'h1', entryId: 'h1', dlqMessageId: 42, since: hoursAgo(2) }),
      { ...approval({ id: 'r1', entryId: null }), kind: 'rule', type: null, componentKey: null },
    ]))
  })

  it('asks for its own cloud, and for every cloud when the scope is all', async () => {
    open('/azure/attention')
    await screen.findByRole('heading', { level: 1, name: /Needs your attention/ })
    await waitFor(() => expect(pendingApi.fetchPendingWork).toHaveBeenCalledWith({ provider: 'azure' }))
    open('/all/attention')
    await waitFor(() => expect(pendingApi.fetchPendingWork).toHaveBeenCalledWith({}))
  })

  it('counts only what needs a person (a rule item is not one), split into approvals and hand-offs, with the oldest', async () => {
    open('/azure/attention')
    const approvals = (await screen.findByText('The Agent stopped and asked')).closest('div')!.parentElement!
    expect(within(approvals).getByText('2')).toBeInTheDocument()
    expect(screen.getByText('ServiceHub stopped; a person decides').closest('div')!.parentElement!).toHaveTextContent('1')
    expect(screen.getByText(/#43 on orders-queue/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'All (3)' })).toBeInTheDocument()
  })

  it('counts every waiting item in its tiles and header when the list is capped, and says the list is the first part', async () => {
    // 2026-12-04, live on Azure: 545 waited and the tiles said 500 (the response cap).
    const items = [handOff({ id: 'h1', entryId: 'h1', dlqMessageId: 42 }), ...Array.from({ length: 499 }, (_, n) => approval({ id: `a${n}`, entryId: `a${n}`, dlqMessageId: 100 + n }))]
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue({ ...page(items), total: 546, approvals: 545, handOffs: 1 })
    open('/azure/attention')
    const approvals = (await screen.findByText('The Agent stopped and asked')).closest('div')!.parentElement!
    expect(within(approvals).getByText('545')).toBeInTheDocument()
    expect(screen.getByLabelText('546 waiting')).toBeInTheDocument()
    expect(screen.getByText(/The list below holds the first 500 of 546 waiting/)).toBeInTheDocument()
  })

  it('never counts cut-off stopped rules or hand-offs as approvals: the server says how many of each kind wait (PR #208 review)', async () => {
    // 600 hand-offs and 5 approvals: the 500-item page is all hand-offs. Inferring "everything cut off is an approval" said 105.
    const items = Array.from({ length: 500 }, (_, n) => handOff({ id: `h${n}`, entryId: `h${n}`, dlqMessageId: 100 + n }))
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue({ ...page(items), total: 605, approvals: 5, handOffs: 600 })
    open('/azure/attention')
    const approvals = (await screen.findByText('The Agent stopped and asked')).closest('div')!.parentElement!
    expect(within(approvals).getByText('5')).toBeInTheDocument()
    expect(screen.getByLabelText('605 waiting')).toBeInTheDocument()
  })

  it('keeps the tab and the filters in the address, and narrows the tiles with them', async () => {
    const user = userEvent.setup()
    const { router } = open('/azure/attention')
    await user.click(await screen.findByRole('tab', { name: /Hand-offs \(1\)/ }))
    expect(router.state.location.search).toContain('type=handOffs')
    await user.click(screen.getByRole('tab', { name: /^All/ }))
    expect(router.state.location.search).not.toContain('type=')
    await user.selectOptions(screen.getByLabelText('Age:'), 'over 1 day')
    expect(router.state.location.search).toContain('age=24h')
    expect(screen.getByRole('tab', { name: 'All (1)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByRole('tab', { name: 'All (3)' })).toBeInTheDocument()
  })

  it('offers only components and families that have something waiting', async () => {
    open('/azure/attention')
    const component = await screen.findByLabelText('Component:')
    expect(within(component).getAllByRole('option').map((o) => o.textContent)).toEqual(['all', 'Service Bus', 'Storage Queues'])
    expect(within(screen.getByLabelText('Family:')).getAllByRole('option')).toHaveLength(2)
  })

  it('says so when nothing waits, and when the read fails shows no list at all', async () => {
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue(page([]))
    open('/azure/attention')
    expect(await screen.findByText('Nothing here needs a person right now.')).toBeInTheDocument()
    expect(screen.getByText('Nothing is waiting')).toBeInTheDocument()
  })

  it('shows an error, not an empty list, when the read fails', async () => {
    vi.mocked(pendingApi.fetchPendingWork).mockRejectedValue(new Error('boom'))
    open('/azure/attention')
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be read')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('adds a Cloud column only for all clouds', async () => {
    open('/all/attention')
    expect(await screen.findByRole('columnheader', { name: 'Cloud' })).toBeInTheDocument()
  })

  it('lets a CamelCase reason wrap between its words, so DeserializationError is never cut mid-word', async () => {
    // Found live 2026-11-22: the cells may wrap anywhere, which cut it mid-syllable and showed "Deserializatio / nError".
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue(page([approval({ id: 'g2', entryId: 'g2', dlqMessageId: 78, deadLetterReason: 'DeserializationError' })]))
    open('/azure/attention')
    const cells = within((await screen.findByText('#78')).closest('tr')!).getAllByRole('cell')
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent)
    const reason = cells[heads.indexOf('Reason')]
    expect(reason.querySelectorAll('wbr')).toHaveLength(1)
    expect(reason).toHaveTextContent('DeserializationError')
  })

  it('keeps the Reason column for the recorded failure and puts why it was held under what is needed', async () => {
    // Found live on Pub/Sub 2026-11-10: with no recorded reason the column showed the gate's sentence as if it were the failure.
    vi.mocked(pendingApi.fetchPendingWork).mockResolvedValue(page([approval({ id: 'g1', entryId: 'g1', dlqMessageId: 77, deadLetterReason: null, reason: 'Stopped and asked' })]))
    open('/azure/attention')
    const cells = within((await screen.findByText('#77')).closest('tr')!).getAllByRole('cell')
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(cells[heads.indexOf('Reason')]).toHaveTextContent(/^No reason recorded$/)
    expect(cells[heads.findIndex((h) => h?.startsWith('What'))]).toHaveTextContent('Approve or rejectStopped and asked')
  })

  it('has no accessibility violations', async () => {
    const { container } = open('/azure/attention')
    await screen.findByRole('table')
    await expectNoAxeViolations(container)
  })
})
