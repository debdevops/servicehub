import axios, { AxiosError } from 'axios'
import type { AxiosAdapter } from 'axios'
import { isDemo } from '../demo/state'

/**
 * The HTTP client. One instance, one place where an API failure becomes something a screen can
 * render honestly.
 *
 * Same origin in production and proxied in development (ADR-0014 D3), so there is no base URL to
 * configure and no CORS to get wrong.
 */
/**
 * How long a call that moves, deletes or sends a message may take. The server has to find the message first, and on a deep Pub/Sub or
 * SQS backlog that runs past the ordinary 30 s. Giving up early cancels the server's work, and the attempt is left with no recorded
 * answer for a person to settle (found live, 2026-12-05).
 */
export const CLOUD_WORK_TIMEOUT_MS = 300_000

export const api = axios.create({
  baseURL: '/api/v1',
  timeout: 30_000,
  headers: { 'Content-Type': 'application/json' },
})

const SESSION_KEY = 'servicehub.session'

/**
 * A random id for this browser session, kept for the session's lifetime. The API records it beside
 * every action so the audit trail can honestly say "from this browser session". It is not a
 * credential and it names nobody. Storage can be blocked, so a fresh id per page load is the
 * fallback — never an error.
 */
export function sessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY)
    if (existing) return existing
    const created = crypto.randomUUID()
    window.sessionStorage.setItem(SESSION_KEY, created)
    return created
  } catch {
    return (sessionId.fallback ??= crypto.randomUUID())
  }
}
sessionId.fallback = undefined as string | undefined

// The demo's whole made-up world loads only when demo mode is on — the real app never downloads it.
const lazyDemoAdapter: AxiosAdapter = async (config) => (await import('../demo/adapter')).demoAdapter(config)

api.interceptors.request.use((config) => {
  config.headers.set('X-ServiceHub-Session', sessionId())
  // Demo mode (unit 6.5): the same client, answering from made-up data — nothing leaves the browser.
  if (isDemo()) config.adapter = lazyDemoAdapter
  return config
})

/** A failure, reduced to what a screen needs to say something true about it. */
export interface ApiProblem {
  /** The stable machine-readable code from the API's ProblemDetails. */
  readonly code: string
  /** One sentence for a person. Never a raw status code, never a stack trace. */
  readonly message: string
  readonly status?: number
  /** Ties this failure to the server logs. */
  readonly correlationId?: string
}

const NETWORK_FAILURE: ApiProblem = {
  code: 'network_unreachable',
  message: 'ServiceHub could not reach its API. Check that the service is running.',
}

const TOOK_TOO_LONG: ApiProblem = {
  code: 'timed_out',
  message: 'ServiceHub took too long to answer. It may still be working — look at what happened before trying again.',
}

/**
 * Turns anything thrown by the client into an {@link ApiProblem}.
 *
 * Every error path in the UI goes through here, so no screen ever has to decide what to show for
 * an unexpected shape — and no screen shows a bare status code.
 */
export function toProblem(error: unknown): ApiProblem {
  if (!axios.isAxiosError(error)) {
    return { code: 'unexpected_failure', message: 'Something went wrong.' }
  }

  const axiosError = error as AxiosError<Record<string, unknown>>
  const data = axiosError.response?.data

  if (!axiosError.response) {
    if (axiosError.code === 'ECONNABORTED' || axiosError.code === 'ETIMEDOUT') return TOOK_TOO_LONG
    return NETWORK_FAILURE
  }

  const code = typeof data?.code === 'string' ? data.code : 'unexpected_failure'
  const detail = typeof data?.detail === 'string' ? data.detail : undefined
  const title = typeof data?.title === 'string' ? data.title : undefined
  const correlationId = typeof data?.correlationId === 'string' ? data.correlationId : undefined

  return {
    code,
    message: detail ?? title ?? 'ServiceHub could not complete that request.',
    status: axiosError.response.status,
    correlationId,
  }
}
