import { describe, expect, it } from 'vitest'
import { summariseLooks } from '@/hooks/useDeadLetters'
import type { DeadLetterLook } from '@/lib/api/namespaces'
import { lookResultText } from '@/next/lib/lookWords'

const look = (over: Partial<DeadLetterLook>): DeadLetterLook => ({
  outcome: 'looked', queuesExamined: 1, newMessages: 0, resolved: 0, unconfirmed: 0, countsAsDeliveryAttempt: true, reason: null,
  lookedAtUtc: '2026-12-04T11:40:00Z', ...over,
} as DeadLetterLook)

describe('what Look now says it found', () => {
  it('says a queue was not read to the end, so a capped batch never reads as "that is all"', () => {
    // The real AWS answer of 2026-12-04: one queue, a full batch of 100, more still in the dead-letter queue.
    const text = lookResultText(summariseLooks([look({ newMessages: 100, unconfirmed: 1 })], new Date()))
    expect(text).toBe('Looked: 100 new. 1 queue was not read to the end, so more may be waiting: press Look now again.')
  })

  it('says nothing more when every queue was read to the end', () => {
    expect(lookResultText(summariseLooks([look({ newMessages: 7 })], new Date()))).toBe('Looked: 7 new.')
  })

  it('names what is gone', () => {
    expect(lookResultText(summariseLooks([look({ newMessages: 0, resolved: 3 })], new Date()))).toBe('Looked: 0 new. 3 no longer there.')
  })

  it('gives the reason a connection could not be read, including a look already running', () => {
    const text = lookResultText(summariseLooks([look({ outcome: 'busy', reason: 'A look at this connection is already running.' })], new Date()))
    expect(text).toBe('1 connection could not be read: A look at this connection is already running.')
  })
})
