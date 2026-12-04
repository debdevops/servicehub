import { describe, expect, it } from 'vitest'
import { httpsUrl } from '@/next/lib/safeUrl'

describe('httpsUrl: a link the server sent is only drawn when it is plain https', () => {
  it('keeps an https address', () => {
    expect(httpsUrl('https://portal.azure.com/#@/resource/subscriptions/x')).toBe('https://portal.azure.com/#@/resource/subscriptions/x')
  })

  it.each(['javascript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'http://example.com/', '/relative/path', 'not a url', '', null, undefined])(
    'refuses %s', value => {
      expect(httpsUrl(value)).toBeNull()
    })

  it.each(['https://user:secret@example.com/', 'https://user@example.com/', 'https://:secret@example.com/'])(
    'refuses %s: a user name or password in a link is shown and sent on click (PR #208 review)', value => {
      expect(httpsUrl(value)).toBeNull()
    })
})
