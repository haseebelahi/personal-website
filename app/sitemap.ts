import type { MetadataRoute } from 'next'

import { allContentSlugs } from '@/lib/content'

const BASE_URL = process.env.SITE_URL ?? 'https://haseebelahi.dev'

/**
 * Every crawlable route: the plain home at `/`, the terminal at `/terminal`,
 * and one page per content node (the same list `app/[...slug]` statically
 * renders). The old `/home` URL is a permanent redirect and is not listed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE_URL}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${BASE_URL}/terminal`, changeFrequency: 'monthly', priority: 0.9 },
    ...allContentSlugs().map((slug) => ({
      url: `${BASE_URL}/${slug.join('/')}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
