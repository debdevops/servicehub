using FluentAssertions;
using ServiceHub.Core.Components;
using Xunit;

namespace ServiceHub.UnitTests.Components;

public sealed class LookDetailsTests
{
    [Fact]
    public void Every_read_worked_writes_nothing_and_reads_back_as_nothing_unread()
    {
        LookDetails.Write(null).Should().BeNull();
        LookDetails.Write([]).Should().BeNull();
        var (unread, everything) = LookDetails.Read(null);
        unread.Should().BeEmpty();
        everything.Should().BeFalse();
    }

    [Fact]
    public void Unread_queues_round_trip()
    {
        var (unread, everything) = LookDetails.Read(LookDetails.Write(["orders", "billing/subscriptions/audit"]));
        unread.Should().BeEquivalentTo(["orders", "billing/subscriptions/audit"]);
        everything.Should().BeFalse();
    }

    [Fact]
    public void Names_that_do_not_fit_the_audit_column_say_so_rather_than_vanish()
    {
        var many = Enumerable.Range(0, 400).Select(i => $"queue-{i}-{new string('x', 40)}").ToList();
        var json = LookDetails.Write(many)!;
        json.Length.Should().BeLessThanOrEqualTo(LookDetails.MaxLength);
        var (unread, everything) = LookDetails.Read(json);
        everything.Should().BeTrue("a queue left off the list must not read as empty");
        unread.Count.Should().BeLessThan(many.Count);
    }

    [Fact]
    public void A_value_that_is_not_ours_is_ignored()
    {
        var (unread, everything) = LookDetails.Read("not json");
        unread.Should().BeEmpty();
        everything.Should().BeFalse();
    }
}
