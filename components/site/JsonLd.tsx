import { serializeJsonLd } from '@/lib/structured-data'

/**
 * Structured data block. A native <script> (not next/script): JSON-LD is data,
 * not executable code, so Next's Script loader is the wrong tool.
 */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
