import { getFilesystem } from '@/lib/content'
import { flattenFiles } from '@/lib/vfs/types'

/**
 * Placeholder host for the terminal (M1). For now it proves the content
 * loader produces a correct tree.
 */
export default function Home() {
  const fs = getFilesystem()
  const files = flattenFiles(fs)

  return (
    <main style={{ padding: '2rem', overflow: 'auto', height: '100%' }}>
      <p style={{ color: 'var(--accent)' }}>M0 scaffold — VFS loaded</p>
      <pre data-testid="tree">
        {files
          .map((f) => `${f.path}  ${f.size}b  ${f.mtime}  ${f.meta.title ?? '-'}`)
          .join('\n')}
      </pre>
    </main>
  )
}
