import { PORTRAIT } from '@/lib/shell/portrait'

import styles from './Portrait.module.css'

/**
 * The Braille portrait from `neofetch`, rendered as real text.
 *
 * Same committed art (`lib/shell/portrait.ts`) as the terminal command — one
 * source of truth, no image request. Each Braille cell packs 2×4 dots, so the
 * 28×16 grid draws as a 56×64-dot portrait in the accent colour.
 */
export function Portrait({ variant }: { variant: 'hero' | 'about' }) {
  return (
    <div
      role="img"
      aria-label="Portrait of Haseeb Elahi in Braille dots"
      className={`${styles.portrait} ${variant === 'hero' ? styles.hero : styles.about}`}
    >
      <pre className={styles.art} aria-hidden="true">{PORTRAIT.join('\n')}</pre>
    </div>
  )
}
