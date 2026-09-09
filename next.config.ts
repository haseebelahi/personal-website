import path from 'node:path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  turbopack: {
    // Pin the workspace root. Without this, Turbopack walks up past the repo
    // and picks up an unrelated lockfile in the home directory.
    root: path.resolve(import.meta.dirname),
  },
}

export default nextConfig
