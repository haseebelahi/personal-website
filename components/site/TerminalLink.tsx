'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

import { enterTerminal } from './terminal'

/**
 * A link into the terminal at `/terminal` that also remembers the choice
 * (used to keep the nudge dot and one-time hint quiet afterwards). Works as a
 * plain link without JavaScript.
 */
export function TerminalLink({
  href,
  className,
  children,
}: {
  href: string
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        enterTerminal()
      }}
    >
      {children}
    </Link>
  )
}
