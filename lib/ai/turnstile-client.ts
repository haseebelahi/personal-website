/**
 * Browser-side Turnstile loader.
 *
 * Nothing is fetched until the visitor actually sends a chat message. When
 * `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is unset this is a no-op and the gate is
 * off end to end, matching the server.
 */

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string
      size?: 'invisible'
      execution?: 'execute'
      callback: (token: string) => void
      'error-callback'?: () => void
      'expired-callback'?: () => void
      'timeout-callback'?: () => void
    },
  ): string
  execute(widget: string): void
  remove(widget: string): void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let loading: Promise<void> | null = null

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = SCRIPT_URL
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => {
        loading = null
        script.remove()
        reject(new Error('turnstile script failed to load'))
      }
      document.head.appendChild(script)
    })
  }
  return loading
}

/** Resolves with a one-use widget token, or undefined if unavailable. */
export async function getTurnstileToken(): Promise<string | undefined> {
  if (!SITE_KEY || typeof window === 'undefined') return undefined

  try {
    await loadScript()
  } catch {
    return undefined
  }
  const api = window.turnstile
  if (!api) return undefined

  return new Promise<string | undefined>((resolve) => {
    const host = document.createElement('div')
    host.style.display = 'none'
    host.setAttribute('aria-hidden', 'true')
    document.body.appendChild(host)

    let settled = false
    let widget: string | null = null
    const finish = (token?: string) => {
      if (settled) return
      settled = true
      if (widget) {
        try {
          api.remove(widget)
        } catch {
          // Widget already gone; the container is removed either way.
        }
      }
      host.remove()
      resolve(token)
    }

    try {
      widget = api.render(host, {
        sitekey: SITE_KEY,
        size: 'invisible',
        execution: 'execute',
        callback: (token) => finish(token),
        'error-callback': () => finish(undefined),
        'expired-callback': () => finish(undefined),
        'timeout-callback': () => finish(undefined),
      })
      api.execute(widget)
    } catch {
      finish(undefined)
    }
  })
}
