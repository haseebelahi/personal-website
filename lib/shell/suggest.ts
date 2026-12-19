/**
 * "Did you mean" suggestions for unknown commands.
 *
 * A suggestion is only helpful when it is nearly certain. The previous
 * threshold accepted anything within two edits, which turned `what` into
 * `cat`. One edit (including an adjacent transposition) catches real typos
 * and stays silent otherwise.
 */

/**
 * Optimal string alignment distance — Levenshtein plus adjacent transposition.
 *
 * Transposition has to count as one edit, not two: `sl` for `ls` and `cta` for
 * `cat` are the typos people actually make, and plain Levenshtein scores them
 * far enough away to lose to unrelated commands.
 */
export function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99

  const rows: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  )
  for (let i = 0; i <= a.length; i++) rows[i][0] = i
  for (let j = 0; j <= b.length; j++) rows[0][j] = j

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
      }
    }
  }
  return rows[a.length][b.length]
}

/** How many edits are still "obviously the same word". */
export const MAX_SUGGESTION_DISTANCE = 1

export function suggest(
  name: string,
  candidates: Iterable<string>,
  maxDistance: number = MAX_SUGGESTION_DISTANCE,
): string | null {
  let best: string | null = null
  let bestScore = maxDistance + 1
  for (const candidate of candidates) {
    // Single-character aliases sit within edit distance of everything.
    if (candidate.length < 2) continue
    const score = distance(name, candidate)
    if (score < bestScore) {
      bestScore = score
      best = candidate
    }
  }
  return best
}
