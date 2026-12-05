using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using ServiceHub.Core.Components;
using ServiceHub.Core.Entities;
using ServiceHub.Core.Enums;
using ServiceHub.Core.Interfaces;
using ServiceHub.Core.Models;
using ServiceHub.Infrastructure.Persistence;
using ServiceHub.Infrastructure.RecoveryLedger;

namespace ServiceHub.UnitTests.RecoveryLedger;

/// <summary>
/// Predicate-matrix tests for <see cref="RecoveryEligibilityGate"/> (roadmap §9/Phase B) — one
/// per predicate, plus ordering and fail-closed behavior. <see cref="AutoReplayExecutorTests"/>'s
/// existing recurrence/rate-limit tests (unchanged assertions, now passing against the gate)
/// separately cover the "bit-for-bit unchanged" regression requirement for that call site.
/// </summary>
public sealed class RecoveryEligibilityGateTests : IDisposable
{
    private const string OwnerId = "entra:test-owner-123";
    private static readonly Guid NamespaceId = Guid.NewGuid();

    private readonly ServiceHubDbContext _dbContext;
    private readonly EligibilityTestLedger _ledger;
    private readonly RecoveryEligibilityGate _gate;

    public RecoveryEligibilityGateTests()
    {
        var options = new DbContextOptionsBuilder<ServiceHubDbContext>()
            .UseSqlite("DataSource=:memory:")
            .Options;
        _dbContext = new ServiceHubDbContext(options);
        _dbContext.Database.OpenConnection();
        _dbContext.Database.EnsureCreated();

        _ledger = new EligibilityTestLedger(_dbContext);
        _gate = new RecoveryEligibilityGate(_ledger, NullLogger<RecoveryEligibilityGate>.Instance);
    }

    public void Dispose()
    {
        _dbContext.Database.CloseConnection();
        _dbContext.Dispose();
    }

    private static RecoveryEligibilityRequest BuildRequest(
        RecoveryOperationKind actionKind = RecoveryOperationKind.Replay,
        RecoveryActorKind actorKind = RecoveryActorKind.User,
        string? entityName = "orders",
        string? bodyHash = "hash-1",
        string? signatureHash = null,
        EnvironmentType? environment = EnvironmentType.Dev,
        bool rateLimitExceeded = false,
        // Defaults to Azure (CanProveDlqAbsence=true) so every pre-existing test not concerned
        // with predicate 5's provider-capability corroboration keeps its original meaning —
        // tests exercising that corroboration specifically pass Aws/Gcp/null.
        CloudProviderType? provider = CloudProviderType.Azure,
        bool fleetRateLimitExceeded = false) =>
        new(OwnerId, actionKind, actorKind, RecoveryTrigger.Manual, NamespaceId, entityName, bodyHash,
            signatureHash, environment, rateLimitExceeded, provider, fleetRateLimitExceeded);

    [Theory]
    [InlineData(RecoverabilityClass.R0Unknown)]
    [InlineData(RecoverabilityClass.R5DetectOnly)]
    [InlineData(RecoverabilityClass.R6NotRecoverable)]
    public async Task Replay_on_a_hand_off_only_class_is_denied_for_every_actor(RecoverabilityClass recoverability)
    {
        foreach (var actor in new[] { RecoveryActorKind.User, RecoveryActorKind.ApiKey, RecoveryActorKind.Automation, RecoveryActorKind.System })
        {
            var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actor) with { Recoverability = recoverability });

            decision.Verdict.Should().Be(EligibilityVerdict.Deny);
            decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonReplayHandOffOnly);
        }
    }

    [Theory]
    [InlineData(RecoverabilityClass.R1ReplayableProvable)]
    [InlineData(RecoverabilityClass.R2ReplayableUnproven)]
    [InlineData(RecoverabilityClass.R4PointerOnly)]
    [InlineData(null)]
    public async Task A_class_that_offers_replay_or_no_class_leaves_the_verdict_as_it_was(RecoverabilityClass? recoverability)
    {
        var plain = await _gate.EvaluateAsync(BuildRequest());
        var withClass = await _gate.EvaluateAsync(BuildRequest() with { Recoverability = recoverability });

        withClass.Should().Be(plain);
    }

    [Fact]
    public async Task Replay_through_a_connection_declared_read_only_is_denied_for_every_actor()
    {
        foreach (var actor in new[] { RecoveryActorKind.User, RecoveryActorKind.ApiKey, RecoveryActorKind.Automation, RecoveryActorKind.System })
        {
            var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actor) with { ConnectionCanSend = false });

            decision.Verdict.Should().Be(EligibilityVerdict.Deny);
            decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonConnectionReadOnly);
        }
    }

    [Theory]
    [InlineData(null)]
    [InlineData(true)]
    public async Task A_connection_not_declared_read_only_leaves_the_verdict_as_it_was(bool? canSend)
    {
        var plain = await _gate.EvaluateAsync(BuildRequest());

        (await _gate.EvaluateAsync(BuildRequest() with { ConnectionCanSend = canSend })).Should().Be(plain);
    }

    [Fact]
    public async Task A_redrive_is_allowed_for_a_person_on_a_class_that_offers_it()
    {
        foreach (var actor in new[] { RecoveryActorKind.User, RecoveryActorKind.ApiKey })
        {
            var decision = await _gate.EvaluateAsync(
                BuildRequest(RecoveryOperationKind.Redrive, actor, bodyHash: null) with { Recoverability = RecoverabilityClass.R3CloudRedriveOnly });

            decision.Verdict.Should().Be(EligibilityVerdict.Allow);
        }
    }

    [Fact]
    public async Task A_redrive_by_an_agent_or_a_rule_is_always_denied_even_with_a_grant_and_a_class_that_offers_it()
    {
        foreach (var actor in new[] { RecoveryActorKind.Automation, RecoveryActorKind.System })
        {
            var decision = await _gate.EvaluateAsync(
                BuildRequest(RecoveryOperationKind.Redrive, actor, signatureHash: "sig") with { Recoverability = RecoverabilityClass.R3CloudRedriveOnly });

            decision.Verdict.Should().Be(EligibilityVerdict.Deny);
            decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRedriveAutomationProhibited);
        }
    }

    [Theory]
    [InlineData(RecoverabilityClass.R0Unknown)]
    [InlineData(RecoverabilityClass.R1ReplayableProvable)]
    [InlineData(RecoverabilityClass.R5DetectOnly)]
    [InlineData(RecoverabilityClass.R6NotRecoverable)]
    [InlineData(null)]
    public async Task A_redrive_is_denied_unless_the_class_offers_a_cloud_redrive(RecoverabilityClass? recoverability)
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(RecoveryOperationKind.Redrive) with { Recoverability = recoverability });

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRedriveNotOffered);
    }

    [Fact]
    public async Task A_redrive_through_a_read_only_connection_is_denied_and_so_is_one_on_production()
    {
        var readOnly = await _gate.EvaluateAsync(
            BuildRequest(RecoveryOperationKind.Redrive) with { Recoverability = RecoverabilityClass.R3CloudRedriveOnly, ConnectionCanSend = false });
        var prod = await _gate.EvaluateAsync(
            BuildRequest(RecoveryOperationKind.Redrive, environment: EnvironmentType.Prod) with { Recoverability = RecoverabilityClass.R3CloudRedriveOnly });

        readOnly.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonConnectionReadOnly);
        prod.Verdict.Should().Be(EligibilityVerdict.Deny, "ServiceHub ships no production elevation, so a Production change is refused");
    }

    [Fact]
    public async Task A_replay_is_unchanged_by_the_redrive_rules()
    {
        var plain = await _gate.EvaluateAsync(BuildRequest());

        (await _gate.EvaluateAsync(BuildRequest() with { Recoverability = RecoverabilityClass.R3CloudRedriveOnly })).Should().Be(plain);
    }

    [Fact]
    public async Task A_purge_is_not_refused_by_the_replay_class_check()
    {
        var decision = await _gate.EvaluateAsync(
            BuildRequest(actionKind: RecoveryOperationKind.Purge) with { Recoverability = RecoverabilityClass.R6NotRecoverable });

        decision.ReasonCode.Should().NotBe(RecoveryEligibilityGate.ReasonReplayHandOffOnly);
    }

    private void SeedLineageEntry(
        string entityName,
        string bodyHash,
        DateTimeOffset begunAt,
        bool markerApplied = true,
        VerificationConfidence? confidence = null,
        string? signatureHash = null)
    {
        var operation = new RecoveryOperation
        {
            OwnerId = OwnerId,
            Kind = RecoveryOperationKind.Replay,
            Trigger = RecoveryTrigger.AutoRule,
            ActorIdentity = "test-rule",
            ActorKind = RecoveryActorKind.Automation,
            ScopeDescription = "test",
            ServiceVersion = "test",
            OpenedAt = begunAt,
            TargetCount = 1,
        };
        _dbContext.RecoveryOperations.Add(operation);

        var entry = new RecoveryLedgerEntry
        {
            OperationId = operation.Id,
            OwnerId = OwnerId,
            NamespaceId = NamespaceId,
            EntityNameSnapshot = entityName,
            BodyHash = bodyHash,
            TargetEntity = entityName,
            BegunAt = begunAt,
            State = RecoveryEntryState.Recovered,
            MarkerApplied = markerApplied,
            VerificationConfidence = confidence,
            SignatureHashSnapshot = signatureHash,
            // Distinct provider identity per seeded entry — the lineage match must never depend
            // on these fields (roadmap: provider MessageId/SequenceNumber are never recovery identity).
            SourceMessageIdSnapshot = $"provider-msg-{Guid.NewGuid():N}",
            SourceSequenceNumberSnapshot = Random.Shared.NextInt64(),
        };
        _dbContext.RecoveryLedgerEntries.Add(entry);
        _dbContext.SaveChanges();
    }

    // ── Predicate 0: emergency stop (§9.4.2, §15.2) ──────────────────────────

    [Theory]
    [InlineData(RecoveryActorKind.Automation)]
    [InlineData(RecoveryActorKind.System)]
    public async Task EmergencyStopActive_AutomationOrSystemActor_Escalates(RecoveryActorKind actorKind)
    {
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("EMERGENCY_STOP_ACTIVE");
    }

    [Theory]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    public async Task EmergencyStopActive_HumanActor_NeverBlockedByPredicate0(RecoveryActorKind actorKind)
    {
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task EmergencyStopNeverActivated_AutomationActor_NotBlockedByPredicate0()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task EmergencyStopActivatedThenCleared_AutomationActor_NoLongerBlocked()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: false, reason: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task EmergencyStopActiveForDifferentOwner_DoesNotBlockThisOwnersAutomation()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);
        await _ledger.RecordEmergencyControlEventAsync(
            "a-different-owner", new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task EmergencyStopQueryThrows_AutomationActor_FailsClosedToEscalate()
    {
        var ledgerMock = new Mock<IRecoveryLedger>();
        ledgerMock
            .Setup(l => l.IsEmergencyStopActiveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("simulated query failure"));
        var gate = new RecoveryEligibilityGate(ledgerMock.Object, NullLogger<RecoveryEligibilityGate>.Instance);

        var decision = await gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("EMERGENCY_STOP_QUERY_ERROR");
    }

    [Fact]
    public async Task EmergencyStopQueryThrows_HumanActor_NeverQueriedAndStillAllowed()
    {
        // Predicate 0 must skip the read entirely for User/ApiKey — "never affects manual
        // recovery" must hold regardless of whether the emergency-stop query itself is healthy.
        var ledgerMock = new Mock<IRecoveryLedger>();
        ledgerMock
            .Setup(l => l.IsEmergencyStopActiveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("simulated query failure"));
        var gate = new RecoveryEligibilityGate(ledgerMock.Object, NullLogger<RecoveryEligibilityGate>.Instance);

        var decision = await gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.User, bodyHash: null));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
        ledgerMock.Verify(
            l => l.IsEmergencyStopActiveAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task EmergencyStopActiveAndPurgeAttempted_AutomationActor_Predicate0FiresBeforePredicate1()
    {
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);

        var decision = await _gate.EvaluateAsync(
            BuildRequest(RecoveryOperationKind.Purge, RecoveryActorKind.Automation));

        decision.ReasonCode.Should().Be("EMERGENCY_STOP_ACTIVE");
    }

    // ── Predicate 1: purge origin (§9.1) ─────────────────────────────────────

    [Theory]
    [InlineData(RecoveryActorKind.Automation)]
    [InlineData(RecoveryActorKind.System)]
    public async Task Purge_AutomationOrSystemActor_Denied(RecoveryActorKind actorKind)
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(RecoveryOperationKind.Purge, actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be("PURGE_AUTOMATION_PROHIBITED");
    }

    [Theory]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    public async Task Purge_HumanActor_NotDeniedByPredicate1(RecoveryActorKind actorKind)
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(RecoveryOperationKind.Purge, actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task Replay_AutomationActor_NotDeniedByPredicate1()
    {
        // Predicate 1 targets Purge only — Automation may still replay (AutoReplayExecutor).
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(
            BuildRequest(RecoveryOperationKind.Replay, RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    // ── Predicate 2: production elevation (§9) ───────────────────────────────

    [Fact]
    public async Task ProductionEnvironment_Denied()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be("PRODUCTION_ELEVATION_REQUIRED");
    }

    [Fact]
    public async Task NonProductionEnvironment_NotDeniedByPredicate2()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Dev));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task ProductionEnvironment_UserWithLiveElevation_Allowed()
    {
        var requester = new RecoveryActor("requester@example.com", RecoveryActorKind.User);
        var approver = new RecoveryActor("approver@example.com", RecoveryActorKind.User);
        var requestResult = await _ledger.RequestProductionElevationAsync(
            OwnerId, NamespaceId, "prod-ns", requester, "incident 123", TimeSpan.FromHours(1));
        await _ledger.ApproveProductionElevationAsync(requestResult.Value.Id, OwnerId, approver, CancellationToken.None);

        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Theory]
    [InlineData(RecoveryActorKind.Automation)]
    [InlineData(RecoveryActorKind.System)]
    public async Task ProductionEnvironment_AutomationOrSystem_AlwaysDenied_EvenWithLiveElevation(RecoveryActorKind actorKind)
    {
        // ADR-0010 §Decision phase 2, M2.4 hard ceiling: no AutoReplayRule ever matches in
        // production, elevation or not.
        var requester = new RecoveryActor("requester@example.com", RecoveryActorKind.User);
        var approver = new RecoveryActor("approver@example.com", RecoveryActorKind.User);
        var requestResult = await _ledger.RequestProductionElevationAsync(
            OwnerId, NamespaceId, "prod-ns", requester, "incident 123", TimeSpan.FromHours(1));
        await _ledger.ApproveProductionElevationAsync(requestResult.Value.Id, OwnerId, approver, CancellationToken.None);

        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod, actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be("PRODUCTION_ELEVATION_REQUIRED");
    }

    [Fact]
    public async Task ProductionEnvironment_UserWithRevokedElevation_Denied()
    {
        var requester = new RecoveryActor("requester@example.com", RecoveryActorKind.User);
        var approver = new RecoveryActor("approver@example.com", RecoveryActorKind.User);
        var requestResult = await _ledger.RequestProductionElevationAsync(
            OwnerId, NamespaceId, "prod-ns", requester, "incident 123", TimeSpan.FromHours(1));
        await _ledger.ApproveProductionElevationAsync(requestResult.Value.Id, OwnerId, approver, CancellationToken.None);
        await _ledger.RevokeProductionElevationAsync(requestResult.Value.Id, OwnerId, approver, "mistake", CancellationToken.None);

        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be("PRODUCTION_ELEVATION_REQUIRED");
    }

    [Fact]
    public async Task ProductionEnvironment_UserWithElevationForDifferentNamespace_Denied()
    {
        var requester = new RecoveryActor("requester@example.com", RecoveryActorKind.User);
        var approver = new RecoveryActor("approver@example.com", RecoveryActorKind.User);
        var requestResult = await _ledger.RequestProductionElevationAsync(
            OwnerId, Guid.NewGuid(), "other-ns", requester, "incident 123", TimeSpan.FromHours(1));
        await _ledger.ApproveProductionElevationAsync(requestResult.Value.Id, OwnerId, approver, CancellationToken.None);

        var decision = await _gate.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        decision.ReasonCode.Should().Be("PRODUCTION_ELEVATION_REQUIRED");
    }

    // ── Predicate 3: recurrence cap (§7.5), actor-conditional per accepted Option B ─────────────

    [Theory]
    [InlineData(RecoveryActorKind.Automation)]
    [InlineData(RecoveryActorKind.System)]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    public async Task FewerThanThreePriorMatches_NotBlockedForAnyActor(RecoveryActorKind actorKind)
    {
        // Harmless for the non-Automation cases: predicate 5 only reads this grant for Automation.
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-1), confidence: VerificationConfidence.Exact);
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-2), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Theory]
    [InlineData(RecoveryActorKind.Automation)]
    [InlineData(RecoveryActorKind.System)]
    public async Task ThreePriorExactConfidenceMatches_AutomationOrSystem_EscalatesWithMatchedCount(RecoveryActorKind actorKind)
    {
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_EXCEEDED");
        decision.MatchedCount.Should().Be(3);
    }

    [Theory]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    public async Task ThreePriorExactConfidenceMatches_HumanActor_NotDeniedByPredicate3(RecoveryActorKind actorKind)
    {
        // Accepted Option B: a human hitting the recurrence cap is not auto-denied by predicate
        // 3 — the gate continues (predicates 4/5 pass here too), so the overall verdict is Allow
        // and the human's recovery is recorded as its own real outcome, not a fabricated Declined.
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task ThreePriorHeuristicConfidenceMatches_AutomationActor_EscalatesWithHeuristicReason()
    {
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1),
                confidence: VerificationConfidence.Heuristic, signatureHash: "sig-1");

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_EXCEEDED_HEURISTIC");
    }

    [Fact]
    public async Task ThreePriorMatchesWithDivergentSignaturesAndUncorroboratedEntry_AutomationActor_EscalatesAsAmbiguousCollision()
    {
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-1),
            markerApplied: false, confidence: VerificationConfidence.Heuristic, signatureHash: "sig-a");
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-2),
            confidence: VerificationConfidence.Exact, signatureHash: "sig-b");
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-3),
            confidence: VerificationConfidence.Exact, signatureHash: "sig-b");

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_AMBIGUOUS_COLLISION");
    }

    [Fact]
    public async Task NoRealMessageIdentity_SkipsPredicate3()
    {
        // No BodyHash (e.g. an untracked message) can't be lineage-checked — must never be
        // treated as a match against other requests sharing the same null-standing-in value.
        var decision = await _gate.EvaluateAsync(BuildRequest(bodyHash: null));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task LineageQueryThrows_FailsClosedToEscalate()
    {
        var ledgerMock = new Mock<IRecoveryLedger>();
        ledgerMock
            .Setup(l => l.FindLineageMatchesAsync(
                It.IsAny<string>(), It.IsAny<Guid?>(), It.IsAny<string>(), It.IsAny<string>(),
                It.IsAny<DateTimeOffset>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("simulated query failure"));
        var gate = new RecoveryEligibilityGate(ledgerMock.Object, NullLogger<RecoveryEligibilityGate>.Instance);

        var decision = await gate.EvaluateAsync(BuildRequest());

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_QUERY_ERROR");
    }

    // ── Predicate 4: rate limit ────────────────────────────────────────────────

    [Fact]
    public async Task RateLimitExceeded_Escalates()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(rateLimitExceeded: true));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRateLimited);
    }

    [Fact]
    public async Task RateLimitNotExceeded_NotDeniedByPredicate4()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(rateLimitExceeded: false));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task FleetRateLimitExceeded_Escalates()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(fleetRateLimitExceeded: true));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonFleetRateLimited);
    }

    [Fact]
    public async Task FleetRateLimitNotExceeded_NotDeniedByPredicate4()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(fleetRateLimitExceeded: false));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task PerRuleRateLimitFiresBeforeFleetRateLimit_WhenBothExceeded()
    {
        var decision = await _gate.EvaluateAsync(
            BuildRequest(rateLimitExceeded: true, fleetRateLimitExceeded: true));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRateLimited);
    }

    // ── Predicate 5: autonomy lookup — enforced per §9.4.3 ──────────────────────

    private async Task SeedGrantAsync(string signatureHash, AutonomyLevel level, string ownerId = OwnerId)
    {
        await _ledger.RecordAutonomyGrantTransitionAsync(
            ownerId, signatureHash, RecoveryOperationKind.Replay,
            AutonomyLevel.Approve, level, "test", evidenceJson: null);
    }

    [Fact]
    public async Task AutomationActor_NullSignatureHash_Escalates()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: null));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_SIGNATURE_HASH_MISSING");
    }

    [Fact]
    public async Task AutomationActor_NoGrantForSignature_Escalates()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_GRANT_INSUFFICIENT");
    }

    [Fact]
    public async Task AutomationActor_GrantAtL3Approve_Escalates()
    {
        // L3 is the permanent human-approved floor — a row does not need to exist for a signature
        // to be "at L3"; this proves an explicit Approve row (e.g. after a demotion) escalates the
        // same as no row at all.
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);
        await _ledger.RecordAutonomyGrantTransitionAsync(
            OwnerId, "sig-1", RecoveryOperationKind.Replay,
            AutonomyLevel.Standing, AutonomyLevel.Approve, "demoted for test", evidenceJson: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_GRANT_INSUFFICIENT");
    }

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_Allows()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL5Unattended_Allows()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Unattended);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Theory]
    [InlineData(CloudProviderType.Aws)]
    [InlineData(CloudProviderType.Gcp)]
    public async Task AutomationActor_GrantAtL4Standing_ProviderCannotProveDlqAbsence_Escalates(CloudProviderType provider)
    {
        // Defense-in-depth: a grant claiming Standing must still be independently corroborated
        // against the target message's own provider capability — this is unreachable via the real
        // promotion path today (AutonomyEvaluationWorker never promotes AWS/GCP past Approve), but
        // the gate itself must not blindly trust the grant alone.
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: provider));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonProviderCannotVerifyAbsence);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL5Unattended_ProviderCannotProveDlqAbsence_Escalates()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Unattended);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: CloudProviderType.Aws));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonProviderCannotVerifyAbsence);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_NullProvider_FailsClosedToEscalate()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: null));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonProviderCannotVerifyAbsence);
    }

    // ── Predicate 5 + DLQ observer attestation override (ADR-004; ADR-0011) ─────

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_AwsWithLiveAttestation_Allowed()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var attestationService = new Mock<IDlqObserverAttestationService>();
        attestationService
            .Setup(s => s.IsLiveAsync(OwnerId, NamespaceId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);
        var gateWithAttestation = new RecoveryEligibilityGate(
            _ledger, NullLogger<RecoveryEligibilityGate>.Instance, metrics: null, attestationService.Object);

        var decision = await gateWithAttestation.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: CloudProviderType.Aws));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_AwsWithNoLiveAttestation_StillEscalates()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var attestationService = new Mock<IDlqObserverAttestationService>();
        attestationService
            .Setup(s => s.IsLiveAsync(OwnerId, NamespaceId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(false);
        var gateWithAttestation = new RecoveryEligibilityGate(
            _ledger, NullLogger<RecoveryEligibilityGate>.Instance, metrics: null, attestationService.Object);

        var decision = await gateWithAttestation.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: CloudProviderType.Aws));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonProviderCannotVerifyAbsence);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_AttestationQueryThrows_FailsClosedToEscalate()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var attestationService = new Mock<IDlqObserverAttestationService>();
        attestationService
            .Setup(s => s.IsLiveAsync(OwnerId, NamespaceId, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("boom"));
        var gateWithAttestation = new RecoveryEligibilityGate(
            _ledger, NullLogger<RecoveryEligibilityGate>.Instance, metrics: null, attestationService.Object);

        var decision = await gateWithAttestation.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: CloudProviderType.Aws));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonProviderCannotVerifyAbsence);
    }

    [Fact]
    public async Task AutomationActor_GrantAtL4Standing_AzureProvider_StillAllows()
    {
        // Azure's CanProveDlqAbsence=true corroborates the grant — the real-world case every
        // current L4/L5 promotion actually represents.
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", provider: CloudProviderType.Azure));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task AutomationActor_GrantExistsForDifferentActionKind_Escalates()
    {
        // The grant lookup is scoped to (OwnerId, SignatureHash, ActionKind) — a Standing grant
        // earned for Replay must never authorize a Purge attempt under the same signature.
        await _ledger.RecordAutonomyGrantTransitionAsync(
            OwnerId, "sig-1", RecoveryOperationKind.Purge,
            AutonomyLevel.Approve, AutonomyLevel.Standing, "test", evidenceJson: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actionKind: RecoveryOperationKind.Replay, actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_GRANT_INSUFFICIENT");
    }

    [Fact]
    public async Task AutomationActor_GrantExistsForDifferentOwner_Escalates()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing, ownerId: "entra:a-different-owner");

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_GRANT_INSUFFICIENT");
    }

    [Theory]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    [InlineData(RecoveryActorKind.System)]
    public async Task NonAutomationActor_NoGrantAndNoSignatureHash_NeverBlockedByPredicate5(RecoveryActorKind actorKind)
    {
        // A human (or System) is never subject to predicate 5 — only unattended Automation needs
        // an earned grant. L3 (manual/human recovery) must keep working exactly as today.
        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind, signatureHash: null));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
    }

    [Fact]
    public async Task AutomationActor_GrantQueryThrows_FailsClosedToEscalate()
    {
        var ledgerMock = new Mock<IRecoveryLedger>();
        ledgerMock
            .Setup(l => l.GetAutonomyGrantAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<RecoveryOperationKind>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("simulated query failure"));
        var gate = new RecoveryEligibilityGate(ledgerMock.Object, NullLogger<RecoveryEligibilityGate>.Instance);

        // bodyHash: null skips predicate 3's lineage query, which this mock never configured —
        // this test is isolating predicate 5's own fail-closed behavior only.
        var decision = await gate.EvaluateAsync(
            BuildRequest(actorKind: RecoveryActorKind.Automation, bodyHash: null, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("AUTONOMY_GRANT_QUERY_ERROR");
    }

    [Fact]
    public async Task AutomationActor_EmergencyStopActive_Predicate0FiresBeforePredicate5EvenWithValidGrant()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Unattended);
        await _ledger.RecordEmergencyControlEventAsync(OwnerId, new RecoveryActor("admin", RecoveryActorKind.User), activate: true, reason: null);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("EMERGENCY_STOP_ACTIVE");
    }

    [Fact]
    public async Task AutomationActor_RecurrenceCapExceeded_Predicate3FiresBeforePredicate5EvenWithValidGrant()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Unattended);
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_EXCEEDED");
    }

    [Fact]
    public async Task AutomationActor_RateLimitExceeded_Predicate4FiresBeforePredicate5EvenWithValidGrant()
    {
        await SeedGrantAsync("sig-1", AutonomyLevel.Unattended);

        var decision = await _gate.EvaluateAsync(BuildRequest(
            actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1", rateLimitExceeded: true));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRateLimited);
    }

    [Fact]
    public async Task AutomationActor_ValidGrantAndHumanRecurrenceContextNotApplicable_PlainAllow()
    {
        // Predicate 5 passing must still surface as a plain Allow (no leftover ReasonCode) when
        // there is no recurrence context to carry — Automation never reaches Option B's carried
        // context since predicate 3 hard-stops it before predicate 5 is ever evaluated.
        await SeedGrantAsync("sig-1", AutonomyLevel.Standing);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.Automation, signatureHash: "sig-1"));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
        decision.ReasonCode.Should().BeNull();
    }

    // ── Predicate ordering ───────────────────────────────────────────────────

    [Fact]
    public async Task PurgeAutomationInProduction_Predicate1FiresBeforePredicate2()
    {
        var decision = await _gate.EvaluateAsync(BuildRequest(
            RecoveryOperationKind.Purge, RecoveryActorKind.Automation, environment: EnvironmentType.Prod));

        decision.ReasonCode.Should().Be("PURGE_AUTOMATION_PROHIBITED");
    }

    [Fact]
    public async Task RecurrenceCapAndRateLimitBothFire_AutomationActor_Predicate3FiresBeforePredicate4()
    {
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(
            BuildRequest(actorKind: RecoveryActorKind.Automation, rateLimitExceeded: true));

        decision.ReasonCode.Should().Be("RECURRENCE_CAP_EXCEEDED");
    }

    [Fact]
    public async Task RecurrenceCapReachedByHumanActor_AnotherPredicateStillDenies()
    {
        // Case 6: predicate 3 doesn't block a human at the cap, but the gate keeps evaluating —
        // a subsequent hard predicate (here, rate limit) can still deny/escalate normally.
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(
            BuildRequest(actorKind: RecoveryActorKind.User, rateLimitExceeded: true));

        decision.Verdict.Should().Be(EligibilityVerdict.Escalate);
        decision.ReasonCode.Should().Be(RecoveryEligibilityGate.ReasonRateLimited);
    }

    // ── Predicate 3 human-recurrence observability (roadmap §9.4.1) ────────────

    [Theory]
    [InlineData(RecoveryActorKind.User)]
    [InlineData(RecoveryActorKind.ApiKey)]
    public async Task RecurrenceCapReachedByHumanActor_AllowedButCarriesReasonCodeAndMatchedCount(
        RecoveryActorKind actorKind)
    {
        for (var i = 0; i < 3; i++)
            SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-i - 1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: actorKind));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
        decision.ReasonCode.Should().Be("RECURRENCE_CAP_EXCEEDED");
        decision.MatchedCount.Should().Be(3);
    }

    [Fact]
    public async Task RecurrenceCapNotReachedByHumanActor_PlainAllowWithNoReasonCode()
    {
        SeedLineageEntry("orders", "hash-1", DateTimeOffset.UtcNow.AddDays(-1), confidence: VerificationConfidence.Exact);

        var decision = await _gate.EvaluateAsync(BuildRequest(actorKind: RecoveryActorKind.User));

        decision.Verdict.Should().Be(EligibilityVerdict.Allow);
        decision.ReasonCode.Should().BeNull();
        decision.MatchedCount.Should().Be(0);
    }

    // ── Metrics wiring (blueprint Gap 15) ───────────────────────────────────

    [Fact]
    public async Task EvaluateAsync_WhenMetricsProvided_RecordsOneEligibilityDecision()
    {
        var factory = new FakeMeterFactory();
        using var metrics = new ServiceHub.Infrastructure.Telemetry.ServiceHubMetrics(factory);
        var recorded = new List<(long Value, KeyValuePair<string, object?>[] Tags)>();
        using var listener = new System.Diagnostics.Metrics.MeterListener();
        listener.InstrumentPublished = (instrument, l) =>
        {
            if (instrument.Name == "servicehub.recovery.eligibility.decisions")
                l.EnableMeasurementEvents(instrument);
        };
        listener.SetMeasurementEventCallback<long>((_, value, tags, _) => recorded.Add((value, tags.ToArray())));
        listener.Start();

        var gateWithMetrics = new RecoveryEligibilityGate(_ledger, NullLogger<RecoveryEligibilityGate>.Instance, metrics);
        var decision = await gateWithMetrics.EvaluateAsync(BuildRequest(environment: EnvironmentType.Prod));

        decision.Verdict.Should().Be(EligibilityVerdict.Deny);
        recorded.Should().ContainSingle();
        recorded[0].Tags.Should().Contain(new KeyValuePair<string, object?>("verdict", "Deny"));
        recorded[0].Tags.Should().Contain(new KeyValuePair<string, object?>("reason", "PRODUCTION_ELEVATION_REQUIRED"));
    }
}
