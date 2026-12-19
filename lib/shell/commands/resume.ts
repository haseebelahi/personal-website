/**
 * `resume` — the thing a recruiter actually wants, one word long.
 *
 * The terminal view is generated from `content/experience/` so it cannot drift
 * from the rest of the site. The PDF is a real file the visitor downloads; if
 * it has not been added yet the command says so rather than serving a 404.
 */

import { isDir, isFile } from '../../vfs/types.ts'
import { lookup } from '../../vfs/resolve.ts'
import { has, parseFlags } from '../flags.ts'
import { fail, ok, span } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command } from '../registry.ts'

export const RESUME_PDF = '/haseeb-elahi-cv.pdf'

export const resume: Command = {
  name: 'resume',
  summary: 'print the CV, or download the PDF',
  usage: 'resume [--pdf]',
  aliases: ['cv'],
  details: '`resume --pdf` downloads it. Without a flag it prints here.',
  complete: (ctx) => (ctx.index === 0 ? ['--pdf'] : []),
  run(ctx) {
    const parsed = parseFlags(ctx.argv)

    if (has(parsed, 'pdf', 'p', 'download', 'd')) {
      ctx.effects.openUrl(RESUME_PDF)
      return ok({
        kind: 'lines',
        lines: [
          [span('downloading ', 'faint'), { text: RESUME_PDF, href: RESUME_PDF }],
          [
            span('if nothing happened, the PDF has not been added yet — ', 'faint'),
            { text: 'contact.md', tone: 'accent', run: 'cat contact.md' },
          ],
        ],
      })
    }

    const about = lookup(ctx.root, '/about.md')
    const experienceDir = lookup(ctx.root, '/experience')
    if (!about || !isFile(about)) return fail('resume', 'about.md is missing')

    const stack = Array.isArray(about.meta.stack) ? about.meta.stack.join(' · ') : ''
    const lines: Span[][] = [
      [{ text: 'HASEEB ELAHI', tone: 'accent', bold: true }],
      [
        span(
          [
            typeof about.meta.role === 'string' ? about.meta.role : '',
            typeof about.meta.location === 'string' ? about.meta.location : '',
          ]
            .filter(Boolean)
            .join(' · '),
          'dim',
        ),
      ],
      ...(stack ? [[span(stack, 'faint')]] : []),
      [],
      [{ text: 'EXPERIENCE', bold: true }],
    ]

    if (experienceDir && isDir(experienceDir)) {
      for (const entry of experienceDir.children) {
        if (!isFile(entry)) continue
        const title = typeof entry.meta.title === 'string' ? entry.meta.title : entry.name
        const role = typeof entry.meta.role === 'string' ? entry.meta.role : ''
        const period = typeof entry.meta.period === 'string' ? entry.meta.period : ''

        lines.push([])
        lines.push([
          { text: title, bold: true },
          ...(role ? [span(` — ${role}`, 'dim')] : []),
        ])
        if (period) lines.push([span(`  ${period}`, 'faint')])
        if (typeof entry.meta.description === 'string') {
          lines.push([span(`  ${entry.meta.description}`, 'dim')])
        }
        lines.push([
          span('  '),
          { text: `cat ${entry.path}`, tone: 'accent', run: `cat ${entry.path}` },
          span(' for detail', 'faint'),
        ])
      }
    }

    lines.push([], [{ text: 'PROJECTS', bold: true }])
    const projects = lookup(ctx.root, '/projects')
    if (projects && isDir(projects)) {
      for (const entry of projects.children) {
        if (!isFile(entry)) continue
        const tags = Array.isArray(entry.meta.tags) ? ` [${entry.meta.tags.join(', ')}]` : ''
        lines.push([])
        lines.push([
          { text: entry.meta.title as string, bold: true },
          span(tags, 'tag'),
        ])
        if (typeof entry.meta.description === 'string') {
          lines.push([span(`  ${entry.meta.description}`, 'dim')])
        }
      }
    }

    lines.push(
      [],
      [
        span('full PDF: ', 'faint'),
        { text: 'resume --pdf', tone: 'accent', run: 'resume --pdf' },
        span('   ·   contact: ', 'faint'),
        { text: 'cat contact.md', tone: 'accent', run: 'cat contact.md' },
      ],
    )

    return ok({ kind: 'lines', lines })
  },
}
