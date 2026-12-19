/**
 * Best-effort client address for rate limiting.
 *
 * On Vercel the platform edge sets `x-real-ip` to the single connecting
 * address, so prefer it: it is not a client-supplied chain. Fall back to the
 * first entry of `x-forwarded-for` (the original client in a proxy chain),
 * trimming whitespace. With neither header — e.g. local development — all
 * callers share the `'unknown'` bucket.
 */
export function clientIp(headers: Pick<Headers, 'get'>): string {
  const real = headers.get('x-real-ip')?.trim()
  if (real) return real

  const forwarded = headers.get('x-forwarded-for')
  const first = forwarded?.split(',')[0]?.trim()
  if (first) return first

  return 'unknown'
}
