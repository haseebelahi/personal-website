'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { enterTerminal } from './terminal'
import styles from './TerminalTeaser.module.css'

/**
 * The plain site's pointer to the terminal.
 *
 * A tiny looping type-on demo, pure CSS + a handful of timeouts — no video,
 * no canvas, no dependency. With `prefers-reduced-motion` it renders the
 * finished transcript statically instead of animating. `TerminalDemo` is
 * exported so the header hint popover can reuse the same transcript in a
 * compact form.
 */

const STEPS: { cmd: string; out: string }[] = [
  { cmd: 'ls projects', out: 'claudia  life-os  psx-portfolio-cli  this-site' },
  { cmd: 'cat about.md', out: 'Most of my job is hands-on: designing, building and shipping.' },
  {
    cmd: 'claude "what does he work on?"',
    out: 'He puts AI to work in the product and in how engineers build it, and helps guide architecture.',
  },
]

interface DemoState {
  step: number
  chars: number
  out: boolean
}

const START: DemoState = { step: 0, chars: 0, out: false }

export function TerminalDemo({ compact = false }: { compact?: boolean }) {
  const [reduced, setReduced] = useState(false)
  // Start on the finished transcript so SSR (and no-JS) shows the whole demo;
  // once hydrated it holds briefly, then loops from the top.
  const [demo, setDemo] = useState<DemoState>({ step: STEPS.length, chars: 0, out: false })

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const apply = () => setReduced(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    if (reduced) return

    let delay: number
    if (demo.step >= STEPS.length) {
      // Hold the finished transcript for a beat, then start over.
      delay = 2600
    } else if (!demo.out) {
      delay = demo.chars < STEPS[demo.step].cmd.length ? 55 : 420
    } else {
      delay = 1700
    }

    const timer = window.setTimeout(() => {
      setDemo((current) => {
        if (current.step >= STEPS.length) return { ...START }
        const command = STEPS[current.step].cmd
        if (!current.out) {
          if (current.chars < command.length) return { ...current, chars: current.chars + 1 }
          return { ...current, out: true }
        }
        return { step: current.step + 1, chars: 0, out: false }
      })
    }, delay)
    return () => window.clearTimeout(timer)
  }, [demo, reduced])

  // Reduced motion (and SSR / pre-hydration) shows the whole transcript.
  const shown = reduced ? STEPS.length : demo.step

  return (
    <div
      className={compact ? `${styles.demo} ${styles.demoCompact}` : styles.demo}
      aria-hidden="true"
    >
      <div className={styles.demoBar}>
        <span>haseeb — zsh</span>
      </div>
      <div className={styles.demoBody}>
        {STEPS.map((line, index) => {
          if (index > shown) return null
          const active = index === shown
          const typed = active && !reduced ? line.cmd.slice(0, demo.chars) : line.cmd
          const showOut = !active || reduced || demo.out
          return (
            <div key={line.cmd} className={styles.demoLine}>
              <div className={styles.demoCmd}>
                <span className={styles.prompt}>❯</span> {typed}
                {active && !reduced && !demo.out ? <span className={styles.caret} /> : null}
              </div>
              {showOut ? <div className={styles.demoOut}>{line.out}</div> : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function TerminalTeaser() {
  const router = useRouter()

  const openTerminal = () => {
    // Same call the header switch makes: remember the choice, mark it tried.
    enterTerminal()
    router.push('/terminal')
  }

  return (
    <section className={styles.card} aria-labelledby="terminal-teaser-title">
      <div className={styles.copy}>
        <h2 id="terminal-teaser-title" className={styles.title}>
          This site is also a terminal
        </h2>
        <p className={styles.body}>
          The whole site is a working shell — a virtual filesystem built from the same markdown,
          with a model that can look things up and open files for you.
        </p>
        <button type="button" className={styles.button} onClick={openTerminal}>
          <span aria-hidden>❯</span> Open the terminal
        </button>
      </div>

      <TerminalDemo />
    </section>
  )
}
