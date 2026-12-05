import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// waitFor/findBy give up after 1 s by default. Under CPU contention (the .NET suites run beside this one in
// `runtest.sh --all`, and lazy-loaded routes transform on first use) that is shorter than a slow-but-correct
// render, and three tests went red for it. A wrong render still fails; only the patience changes.
// 2026-12-04: 5 s was still short for the first import of a lazy page under coverage right after the .NET suites (a different
// test each full run — replayDialog, sendDialog — each green 3/3 alone). The per-test limit stays 20 s.
configure({ asyncUtilTimeout: 10_000 })

// The app reads its version from a define() in vite.config.ts. Tests get a stand-in so a component
// that renders the version does not have to care.
const env = import.meta.env as unknown as Record<string, unknown>
env.VITE_APP_VERSION ??= '5.0.0-test'

// Recent Node versions ship their own `localStorage`, which shadows jsdom's and is unusable without
// a backing file (`window.localStorage` is then undefined). Tests get a plain in-memory store, so
// what a component does with storage is the same on every Node version.
function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
}
Object.defineProperty(window, 'localStorage', { value: memoryStorage(), configurable: true })

// jsdom has no layout, so it never implemented `scrollIntoView` — every real browser has. A no-op
// stand-in, so a component that scrolls a `#fragment` into view (the hash-scroll effect, Help's
// `?topic=`, "Look at the Agent bar ↓") doesn't crash the tests that exercise it.
Element.prototype.scrollIntoView ??= () => {}
