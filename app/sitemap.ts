import type { MetadataRoute } from 'next'

import { allContentSlugs } from '@/lib/content'

const BASE_URL = process.env.SITE_URL ?? 'https://haseebelahi.dev'

/**
 * Every crawlable route: the terminal root, the plain home, and one page per
 * content node (the same list `app/[...slug]` statically renders).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${BASE_URL}/`, changeFrequency: 'monthly', priority: 1 },
    { url: `${BASE_URL}/home`, changeFrequency: 'monthly', priority: 0.9 },
    ...allContentSlugs().map((slug) => ({
      url: `${BASE_URL}/${slug.join('/')}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ]
}
