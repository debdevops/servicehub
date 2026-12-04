/**
 * The API groups a dead letter with no recorded reason under the signature reason "Unknown"; every list says "No reason recorded".
 * One word for one thing: the signature screens say the same (2026-12-04, Google Home showed four rows reading only "Unknown").
 */
export function signatureReason(reason: string | null | undefined): string {
  return !reason || reason === 'Unknown' ? 'No reason recorded' : reason
}

/** The last part of an entity path (`topic/subscriptions/sub` → `sub`), to tell apart signatures that share a reason. */
export function entityShort(entity: string): string {
  const parts = entity.split('/')
  return parts[parts.length - 1] || entity
}
