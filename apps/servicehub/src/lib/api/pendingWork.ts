import { api, CLOUD_WORK_TIMEOUT_MS } from './client'
import { Intent, withIntent } from './intentHeaders'
import type { CloudProvider, EnvironmentKind } from './namespaces'
import type { ReplayOutcome } from './replay'

/** One thing waiting for a person. `reason` is the plain sentence; `reasonCode` travels beside it, never flattened. */
export interface PendingWorkItem {
  readonly kind: 'approval' | 'rule' | 'agent' | 'unresolved'
  readonly id: string
  readonly entryId: string | null
  readonly agentId: string | null
  readonly dlqMessageId: number | null
  readonly namespaceId: string | null
  readonly namespaceName: string | null
  readonly provider: CloudProvider | null
  readonly environment: EnvironmentKind | null
  readonly entity: string | null
  readonly deadLetterReason: string | null
  readonly ruleId: number | null
  readonly ruleName: string | null
  readonly reasonCode: string
  readonly reason: string
  readonly since: string
  /** The component the item is on (`sqs`, `service-bus`…); null for a rule or an agent, or when the catalogue has none. */
  readonly componentKey?: string | null
  /** `approval` waits for yes or no; `handOff` is an attempt with no recorded answer; null for a rule or an agent. */
  readonly type?: 'approval' | 'handOff' | null
  /** The stop reason's family (`policyBlocked`, `unverified`…), looked up from `reasonCode`; null when unknown. */
  readonly family?: string | null
  /** True when the rule that prepared this approval has since been deleted; the approval still waits for a person. Absent otherwise. */
  readonly ruleDeleted?: boolean | null
}

export interface PendingWorkPage {
  readonly items: readonly PendingWorkItem[]
  readonly total: number
  readonly byProvider: readonly { readonly provider: CloudProvider; readonly count: number }[]
  readonly agents: number
  /** Every approval waiting, not only those on this page (the list is capped at 500). Absent from servers before 5.0.0. */
  readonly approvals?: number
  /** Every hand-off waiting, likewise. */
  readonly handOffs?: number
}

export interface PendingWorkScope {
  readonly provider?: CloudProvider
  readonly namespaceId?: string
  readonly environment?: EnvironmentKind
  readonly reason?: string
}

const providerParam = (p: CloudProvider) => ({ azure: 'Azure', aws: 'Aws', gcp: 'Gcp' })[p]

export async function fetchPendingWork(scope: PendingWorkScope = {}): Promise<PendingWorkPage> {
  const { provider, ...rest } = scope
  return (await api.get<PendingWorkPage>('/pending-work', { params: { limit: 500, ...rest, provider: provider ? providerParam(provider) : undefined } })).data
}

/** Yes: replays through the one gated route, as you. */
export async function approvePending(entryId: string): Promise<ReplayOutcome> {
  return (await api.post<ReplayOutcome>(`/pending-work/${entryId}/approve`, undefined, { headers: withIntent(Intent.ApproveEscalation), timeout: CLOUD_WORK_TIMEOUT_MS })).data
}

/**
 * Says what happened to an attempt whose answer was lost (ServiceHub stopped, or lost contact with the cloud, before it could record
 * whether the message was put back). Recorded with your name; it closes the entry as written off and invents neither a success nor a
 * failure. Only then may a fresh, gated attempt be made.
 */
export async function resolvePending(entryId: string, reason: string): Promise<void> {
  await api.post(`/pending-work/${entryId}/resolve`, { reason }, { headers: withIntent(Intent.ResolveUnknownOutcome) })
}

/** No: recorded with your name and reason. Deletes nothing. */
export async function declinePending(entryId: string, reason: string): Promise<void> {
  await api.post(`/pending-work/${entryId}/decline`, { reason }, { headers: withIntent(Intent.DeclineEscalation) })
}
