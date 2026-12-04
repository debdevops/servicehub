using System.Text.Json;

namespace ServiceHub.Core.Components;

/// <summary>
/// The details a Look now keeps on its audit record (<c>AuditLog.DetailsJson</c>, no new column): the queues whose read failed outright.
/// Without them the overview read a queue it could not read as "0 at your last look" — a look that found nothing and a look that could
/// not see are not the same answer.
/// </summary>
public static class LookDetails
{
    /// <summary>The audit column holds at most this many characters; names that do not fit set <c>more</c> instead.</summary>
    public const int MaxLength = 8000;

    private sealed record Shape(IReadOnlyList<string> Unread, bool More);

    /// <summary>The JSON for the audit record, or null when every read worked.</summary>
    public static string? Write(IReadOnlyList<string>? unread)
    {
        if (unread is not { Count: > 0 })
        {
            return null;
        }

        for (var keep = unread.Count; keep >= 0; keep--)
        {
            var json = JsonSerializer.Serialize(new Shape([.. unread.Take(keep)], keep < unread.Count), JsonSerializerOptions.Web);
            if (json.Length <= MaxLength)
            {
                return json;
            }
        }

        return JsonSerializer.Serialize(new Shape([], true), JsonSerializerOptions.Web);
    }

    /// <summary>
    /// What a look's audit record says it could not read. <c>Everything</c> is true when some names did not fit, so no queue without a
    /// recorded row may be shown as empty. A missing or unreadable value means every read worked (looks before this field said nothing).
    /// </summary>
    public static (IReadOnlySet<string> Unread, bool Everything) Read(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return (new HashSet<string>(StringComparer.Ordinal), false);
        }

        try
        {
            var shape = JsonSerializer.Deserialize<Shape>(json, JsonSerializerOptions.Web);
            return (new HashSet<string>(shape?.Unread ?? [], StringComparer.Ordinal), shape?.More == true);
        }
        catch (JsonException)
        {
            return (new HashSet<string>(StringComparer.Ordinal), false);
        }
    }
}
