import { api } from './client'
import { Intent, withIntent } from './intentHeaders'

export type CloudProvider = 'azure' | 'aws' | 'gcp'
export type EnvironmentKind = 'dev' | 'uat' | 'prod'
export type AuthType =
  | 'connectionString'
  | 'managedIdentity'
  | 'servicePrincipal'
  | 'defaultAzureCredential'
  | 'awsAccessKey'
  | 'awsIamRole'
  | 'awsOidc'
  | 'gcpServiceAccount'
  | 'gcpWorkloadIdentity'
export type EntityKind = 'queue' | 'topic' | 'subscription'

/**
 * What a provider genuinely supports. It arrives on every namespace, so the UI asks it "can this do
 * X?" and never derives the answer from the provider's name (rule R4).
 */
export interface ProviderCapabilities {
  readonly supportsMessageCounts: boolean
  readonly supportsManualDeadLetter: boolean
  readonly supportsPurge: boolean
  readonly supportsScheduledMessages: boolean
  readonly supportsRepeatablePeek: boolean
  readonly supportsRecoveryMarker: boolean
  readonly canProveDlqAbsence: boolean
  readonly supportsTopics: boolean
  readonly supportsSubscriptions: boolean
  /** True when the cloud's own counts are estimates (SQS): show them as approximate, never exact. The API always sends it; older fixtures may not. */
  readonly countsAreApproximate?: boolean
  readonly notes: string
}

/**
 * A connected namespace. There is no connection string on this type because the API never sends
 * one — not masked, not hashed.
 */
export interface Namespace {
  readonly id: string
  readonly name: string
  readonly displayName: string | null
  readonly description: string | null
  readonly provider: CloudProvider
  readonly environment: EnvironmentKind
  readonly authType: AuthType
  readonly awsRegion: string | null
  readonly gcpProjectId: string | null
  readonly isActive: boolean
  readonly createdAt: string
  readonly lastConnectionTestAt: string | null
  readonly lastConnectionTestSucceeded: boolean | null
  /** Null only when this build has no adapter for the provider. */
  readonly capabilities: ProviderCapabilities | null
  /** What the person declared: false is read-only, true is read and send, null/absent is not said (treated as may send). */
  readonly canSend?: boolean | null
  /** The one notification channel told about this connection; null/absent means every enabled channel. */
  readonly ownerChannelId?: string | null
}

export interface ConnectNamespaceInput {
  readonly name: string
  readonly provider: CloudProvider
  readonly authType: AuthType
  /** The credential. Sent once, on connect; the API never returns it. */
  readonly connectionString?: string
  readonly displayName?: string
  readonly description?: string
  readonly environment?: EnvironmentKind
  readonly awsRegion?: string
  readonly gcpProjectId?: string
  /** False declares the connection read-only. */
  readonly canSend?: boolean
}

export interface ConnectionTest {
  readonly isConnected: boolean
  readonly message: string
  readonly testedAt: string
}

export interface EntityKindCount {
  readonly kind: EntityKind
  readonly count: number
}

/**
 * Message totals are `null` — not `0` — when the provider cannot count messages. "Empty" and
 * "cannot know" are different answers (rule R5); a screen must render them differently.
 */
export interface NamespaceStats {
  readonly namespaceId: string
  readonly entities: readonly EntityKindCount[]
  readonly activeMessages: number | null
  readonly deadLetterMessages: number | null
  readonly messageCountsSupported: boolean
  readonly observedAt: string
}

export interface Entity {
  readonly name: string
  readonly kind: EntityKind
  readonly activeMessages: number | null
  readonly deadLetterMessages: number | null
  readonly deadLetterTargetName: string | null
  /** Messages in the transfer dead-letter queue (Service Bus only); null where the cloud has none. */
  readonly transferDeadLetterMessages?: number | null
}

export interface EntityList {
  readonly namespaceId: string
  readonly entities: readonly Entity[]
}

export async function fetchNamespaces(): Promise<Namespace[]> {
  return (await api.get<Namespace[]>('/namespaces')).data
}

export async function fetchNamespace(id: string): Promise<Namespace> {
  return (await api.get<Namespace>(`/namespaces/${id}`)).data
}

export async function connectNamespace(input: ConnectNamespaceInput): Promise<Namespace> {
  return (await api.post<Namespace>('/namespaces', input, { headers: withIntent(Intent.CreateNamespace) })).data
}

export async function testConnection(id: string): Promise<ConnectionTest> {
  return (await api.post<ConnectionTest>(`/namespaces/${id}/test-connection`)).data
}

export async function removeNamespace(id: string): Promise<void> {
  await api.delete(`/namespaces/${id}`, { headers: withIntent(Intent.DeleteNamespace) })
}

export async function fetchNamespaceStats(id: string): Promise<NamespaceStats> {
  return (await api.get<NamespaceStats>(`/namespaces/${id}/stats`)).data
}

/** One endpoint for every kind: which kinds exist is a capability, not a route. */
export async function fetchEntities(id: string, kind?: EntityKind): Promise<EntityList> {
  return (await api.get<EntityList>(`/namespaces/${id}/entities`, { params: kind ? { kind } : undefined })).data
}

/** One limit of an entity, in the cloud's own words ("Lock duration", "30 seconds"). */
export interface EntitySetting {
  readonly label: string
  readonly value: string
}

/** `settings` is null when the cloud does not read limits for this kind of entity: "not read", never an empty list. */
export interface EntitySettings {
  readonly name: string
  readonly kind: EntityKind
  readonly settings: readonly EntitySetting[] | null
}

/** Read from the cloud on demand, one entity at a time (some clouds need a call per entity), not with the list. */
export async function fetchEntitySettings(id: string, name: string, kind: EntityKind): Promise<EntitySettings> {
  return (await api.get<EntitySettings>(`/namespaces/${id}/entities/settings`, { params: { name, kind } })).data
}

/** What one "look now" found. `countsAsDeliveryAttempt` is true where looking was a receive (no repeatable peek). */
export interface DeadLetterLook {
  readonly outcome: 'looked' | 'busy' | 'failed'
  readonly queuesExamined: number
  readonly newMessages: number
  readonly resolved: number
  readonly unconfirmed: number
  readonly countsAsDeliveryAttempt: boolean
  readonly reason: string | null
  readonly lookedAtUtc: string
}

/**
 * Looks at a namespace's dead letters now and records them. On AWS and Google Cloud this is the only way they
 * reach the list — ServiceHub never looks there on its own, because a look counts as a delivery attempt.
 * A slow cloud can take tens of seconds per queue (SQS long-polls), hence the longer timeout.
 */
export async function lookAtDeadLetters(id: string): Promise<DeadLetterLook> {
  return (await api.post<DeadLetterLook>(`/namespaces/${id}/dead-letters/look`, undefined, { headers: withIntent(Intent.LookAtDeadLetters), timeout: 180_000 })).data
}

/**
 * Where "confirming fixes" stands for a cloud that cannot confirm one by itself (AWS, Google Cloud). `needed` is false for a cloud that
 * can (Azure): there is nothing to set up. `live` is true only while ServiceHub has recently been able to see the cloud's whole dead-letter
 * queue — never assumed. `needsReference` and `referenceHint` come from the cloud's own check, never from its name (R4).
 */
export interface DlqObserver {
  readonly needed: boolean
  readonly enabled: boolean
  readonly live: boolean
  readonly observerReference: string | null
  readonly dlqEntityName: string | null
  readonly stalenessBoundMinutes: number
  readonly lastCanarySentAt: string | null
  readonly lastConfirmedAt: string | null
  readonly status: string
  readonly needsReference: boolean
  readonly referenceHint: string | null
}

export interface ConfigureDlqObserverInput {
  readonly enabled: boolean
  readonly observerReference?: string
  readonly dlqEntityName?: string
}

/** What "check now" found. `complete` is only present when a queue was named and the cloud's check can list it to the end. */
export interface DlqObserverCheck {
  readonly healthy: boolean
  readonly reason: string | null
  readonly complete: boolean | null
  readonly incompleteReason: string | null
  readonly count: number | null
}

export async function fetchDlqObserver(id: string): Promise<DlqObserver> {
  return (await api.get<DlqObserver>(`/namespaces/${id}/dlq-observer`)).data
}

/** Says whether ServiceHub may send through this connection (Admin). `null` clears the declaration. */
export async function declareCanSend(id: string, canSend: boolean | null): Promise<Namespace> {
  return (await api.put<Namespace>(`/namespaces/${id}/can-send`, { canSend }, { headers: withIntent(Intent.DeclareCanSend) })).data
}

/** Chooses which notification channel is told about this connection (Admin). `null` means every enabled channel. */
export async function setOwnerChannel(id: string, channelId: string | null): Promise<Namespace> {
  return (await api.put<Namespace>(`/namespaces/${id}/owner-channel`, { channelId }, { headers: withIntent(Intent.SetOwnerChannel) })).data
}

export async function configureDlqObserver(id: string, input: ConfigureDlqObserverInput): Promise<DlqObserver> {
  return (await api.put<DlqObserver>(`/namespaces/${id}/dlq-observer`, input, { headers: withIntent(Intent.ConfigureDlqObserver) })).data
}

/** Reads the cloud's dead-letter queue the way a fix check would, changing nothing. An AWS scan can take up to a few minutes. */
export async function checkDlqObserver(id: string): Promise<DlqObserverCheck> {
  return (await api.post<DlqObserverCheck>(`/namespaces/${id}/dlq-observer/check`, undefined, { headers: withIntent(Intent.ConfigureDlqObserver), timeout: 300_000 })).data
}
