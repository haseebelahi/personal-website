import { PORTRAIT, PORTRAIT_INK } from '@/lib/shell/portrait'

import styles from './Portrait.module.css'

/**
 * The Braille portrait from `neofetch`, rendered as real text.
 *
 * Same committed art (`lib/shell/portrait.ts`) as the terminal command — one
 * source of truth, no image request. Each Braille cell packs 2×4 dots, so the
 * 28×22 grid draws as a 56×88-dot portrait in the accent colour. Both the
 * light-on-dark and inverted ink-on-paper variants are rendered, and CSS picks
 * one from `data-theme` — the server need not know the theme.
 */
export function Portrait({ variant }: { variant: 'hero' | 'about' }) {
  return (
    <div
      role="img"
      aria-label="Portrait of Haseeb Elahi in Braille dots"
      className={`${styles.portrait} ${variant === 'hero' ? styles.hero : styles.about}`}
    >
      <pre className={`${styles.art} ${styles.lightArt}`} aria-hidden="true">
        {PORTRAIT.join('\n')}
      </pre>
      <pre className={`${styles.art} ${styles.inkArt}`} aria-hidden="true">
        {PORTRAIT_INK.join('\n')}
      </pre>
    </div>
  )
}
