import { describe, expect, it } from 'vitest'
import { summariseLooks } from '@/hooks/useDeadLetters'
import type { DeadLetterLook } from '@/lib/api/namespaces'
import { lookResultText } from '@/next/lib/lookWords'

const look = (over: Partial<DeadLetterLook>): DeadLetterLook => ({
  outcome: 'looked', queuesExamined: 1, newMessages: 0, resolved: 0, unconfirmed: 0, countsAsDeliveryAttempt: true, reason: null,
  lookedAtUtc: '2026-12-04T11:40:00Z', ...over,
} as DeadLetterLook)

describe('what Look now says it found', () => {
  it('says a sampled queue may hold more, so a full batch never reads as "that is all"', () => {
    // The real AWS answer of 2026-12-04: one queue, a full batch of 100, more still in the dead-letter queue.
    const text = lookResultText(summariseLooks([look({ newMessages: 100, unconfirmed: 1 })], new Date()))
    expect(text).toBe('Looked: 100 new. 1 queue was read as a sample (this cloud hands back part of a queue at a time), so more may be waiting; another look reads more.')
  })

  it('never tells a person a sampled queue "was not read to the end" (the server counts every queue a sample read, even empty ones)', () => {
    // Google peeks every subscription and marks each unconfirmed: the old sentence followed every look there, empty queues included.
    const text = lookResultText(summariseLooks([look({ queuesExamined: 3, unconfirmed: 3 })], new Date()))
    expect(text).not.toContain('not read to the end')
  })

  it('keeps "not read to the end" for a cloud that pages its whole queue (a read that failed part way)', () => {
    const text = lookResultText(summariseLooks([look({ newMessages: 4, unconfirmed: 1, countsAsDeliveryAttempt: false })], new Date()))
    expect(text).toBe('Looked: 4 new. 1 queue was not read to the end, so more may be waiting: press Look now again.')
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
