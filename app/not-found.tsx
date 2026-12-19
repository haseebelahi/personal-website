import Link from 'next/link'

export const metadata = { title: '404' }

export default function NotFound() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        height: '100dvh',
        padding: '3rem',
        color: 'var(--fg-dim)',
      }}
    >
      <p>
        <span style={{ color: 'var(--error)' }}>404</span> — no such file or directory
      </p>
      <p style={{ color: 'var(--fg-faint)' }}>
        <Link href="/terminal?c=ls" style={{ color: 'var(--accent)' }}>
          run `ls`
        </Link>{' '}
        to see what is actually here.
      </p>
      <p style={{ color: 'var(--fg-faint)' }}>
        or go back to the{' '}
        <Link href="/terminal" style={{ color: 'var(--accent)' }}>
          terminal
        </Link>{' '}
        or the{' '}
        <Link href="/" style={{ color: 'var(--accent)' }}>
          plain site
        </Link>
        .
      </p>
    </div>
  )
}
