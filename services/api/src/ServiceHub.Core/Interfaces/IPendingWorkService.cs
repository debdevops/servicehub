using ServiceHub.Core.Enums;

namespace ServiceHub.Core.Interfaces;

/// <summary>
/// Everything waiting for a person (units 5.1, 5.6): replays an agent stopped and asked about, and agents that have
/// stopped working. Read from what is already durable (the ledger) and what the running process knows (the agent
/// registry) — no table of its own, no read/unread state. An item leaves the list only when the work is resolved.
/// </summary>
public interface IPendingWorkService
{
    /// <summary>The pending work the caller may see, most urgent first, narrowed to a cloud / namespace / environment. At most <paramref name="limit"/> items
    /// (<c>int.MaxValue</c> for every one, to count); a response is capped by its controller, not here.</summary>
    Task<PendingWorkPage> ListAsync(PendingWorkScope scope, int limit, CancellationToken cancellationToken);
}

/// <summary>
/// Who is asking and what they narrowed to. <see cref="AllowedNamespaceIds"/> null = unrestricted. <see cref="EntryId"/> asks for
/// exactly one waiting approval, however many others wait — a list is capped, so a lookup must not depend on it.
/// </summary>
public sealed record PendingWorkScope(
    string OwnerId,
    IReadOnlySet<Guid>? AllowedNamespaceIds,
    CloudProviderType? Provider = null,
    Guid? NamespaceId = null,
    EnvironmentType? Environment = null,
    string? ReasonCode = null,
    Guid? EntryId = null);

/// <summary>One thing waiting for a person.</summary>
/// <param name="Kind"><c>approval</c> — a replay waits for yes or no · <c>rule</c> — a rule switched itself off · <c>agent</c> — an agent has stopped working · <c>unresolved</c> — an attempt to put a message back has no recorded answer, so nothing may try again until a person says what happened.</param>
/// <param name="Id">Stable: the entry id for an approval, <c>rule:{id}</c> for a rule, <c>agent:{id}</c> for an agent, the entry id for an unresolved attempt.</param>
/// <param name="EntryId">The Declined ledger entry (approvals).</param>
/// <param name="AgentId">The agent (agent items).</param>
/// <param name="DlqMessageId">The dead letter it is about (approvals) — what Approve replays.</param>
/// <param name="NamespaceId">Where.</param>
/// <param name="NamespaceName">The namespace's name when it was asked.</param>
/// <param name="Provider">azure · aws · gcp; null for an agent (agents serve every cloud).</param>
/// <param name="Environment">dev · uat · prod.</param>
/// <param name="Entity">The queue or subscription.</param>
/// <param name="DeadLetterReason">What the cloud recorded, if anything.</param>
/// <param name="RuleId">The rule that wanted to act.</param>
/// <param name="RuleName">Its name.</param>
/// <param name="ReasonCode">The gate's code (or AGENT_STALE / AGENT_FAILING), never flattened.</param>
/// <param name="Reason">The same, in one plain sentence.</param>
/// <param name="Since">When it started waiting.</param>
/// <param name="ComponentKey">The component the item is on (<c>sqs</c>, <c>service-bus</c>…), from the catalogue. Null for a rule or an agent, or when the catalogue has no component for the entity.</param>
/// <param name="Type"><c>approval</c> for a replay waiting for yes or no, <c>handOff</c> for an attempt with no recorded answer; null for a rule or an agent.</param>
/// <param name="Family">The stop reason's family in camelCase (<c>policyBlocked</c>…), looked up from <paramref name="ReasonCode"/>; null for a code this version does not know. Never stored.</param>
/// <param name="RuleDeleted"><c>true</c> when the rule that prepared this approval has since been deleted. The approval still waits for a
/// person: deleting a rule neither answers nor hides what it prepared. Null when the rule exists or the item has no rule.</param>
public sealed record PendingWorkItem(
    string Kind, string Id, Guid? EntryId, string? AgentId, long? DlqMessageId, Guid? NamespaceId, string? NamespaceName,
    string? Provider, string? Environment, string? Entity, string? DeadLetterReason, long? RuleId, string? RuleName,
    string ReasonCode, string Reason, DateTimeOffset Since,
    string? ComponentKey = null, string? Type = null, string? Family = null, bool? RuleDeleted = null);

/// <summary>A count per cloud — "2 waiting, both on AWS".</summary>
public sealed record PendingWorkProviderCount(string Provider, int Count);

/// <summary>
/// The list, its full count, and the count per cloud (agent items have no cloud and are counted apart). <paramref name="Approvals"/> and
/// <paramref name="HandOffs"/> count every item of that kind, not only those in <paramref name="Items"/>: a page cut at its cap cannot say
/// which kinds were cut, so a screen never infers them (PR #208 review).
/// </summary>
public sealed record PendingWorkPage(
    IReadOnlyList<PendingWorkItem> Items, int Total, IReadOnlyList<PendingWorkProviderCount> ByProvider, int Agents, int Approvals, int HandOffs);
