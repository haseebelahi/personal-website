'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'

import { writeMode } from '@/lib/mode'

/**
 * A link back into the terminal that also remembers the choice, so the next
 * bare visit to `/` does not bounce the visitor back to the plain page.
 * Works as a plain link without JavaScript.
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
        writeMode('terminal')
      }}
    >
      {children}
    </Link>
  )
}
