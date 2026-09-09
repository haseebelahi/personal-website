/**
 * Tools the assistant can call.
 *
 * Two kinds, and the distinction is the security model:
 *
 * - **Server tools** (`list_dir`, `read_file`) run here and return data.
 * - **Client actions** (`open_editor`) return an instruction the terminal
 *   already knows how to carry out. The model cannot ask the browser to do
 *   anything the visitor could not do themselves by typing a command, so the
 *   blast radius of a bad tool call is "opened the wrong file".
 *
 * Schemas are in OpenAI function-calling shape, which is what OpenRouter's
 * API expects.
 */

import { isDir, type VDir } from '../vfs/types'
import { listChildren, lookup, resolvePath } from '../vfs/resolve'

export interface ToolSchema {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

const ALL_TOOLS: ToolSchema[] = [
  {
    type: 'function',
    function: {
      name: 'list_dir',
      description:
        'List the contents of a directory on the site. Use "/" for the root. Returns names, whether each is a file or directory, and each file’s one-line description.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path, e.g. "/" or "/projects".',
          },
        },
        required: ['path'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description:
        'Read the full markdown source of one content file. Use this to quote or check a detail precisely rather than relying on memory.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to a file, e.g. "/projects/codegraph.md".',
          },
        },
        required: ['path'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'open_editor',
      description:
        'Open a file in the editor window on the visitor’s screen. Use when showing is better than describing. At most one per reply, and only for something the visitor asked to see.',
      parameters: {
        type: 'object',
        properties: {
          path: {
            type: 'string',
            description: 'Absolute path to a file, e.g. "/projects/codegraph.md".',
          },
        },
        required: ['path'],
        additionalProperties: false,
      },
    },
  },
]

/** An instruction for the browser to carry out. */
export interface ClientAction {
  kind: 'open_editor'
  path: string
}

export interface ToolOutcome {
  /** Text returned to the model as the tool result. */
  result: string
  /** Emitted to the client to execute, if any. */
  action?: ClientAction
}

function describe(root: VDir, path: string): string {
  const node = lookup(root, path)
  if (!node) return `error: no such path: ${path}`
  if (!isDir(node)) return `error: not a directory: ${path}`

  const lines = listChildren(node).map((child) => {
    const kind = isDir(child) ? 'dir ' : 'file'
    const description =
      typeof child.meta.description === 'string' ? ` — ${child.meta.description}` : ''
    return `${kind}  ${child.path}${description}`
  })

  return lines.length > 0 ? lines.join('\n') : '(empty)'
}

/**
 * Executes a tool call. Unknown tools and bad paths return an error string
 * rather than throwing: the model should see the failure and recover, not
 * have the whole turn collapse.
 */
export function runTool(root: VDir, name: string, rawArgs: string): ToolOutcome {
  let args: { path?: unknown }
  try {
    args = JSON.parse(rawArgs || '{}')
  } catch {
    return { result: `error: could not parse arguments for ${name}` }
  }

  const requested = typeof args.path === 'string' ? args.path : ''
  // Always resolve from the root: a relative or `..`-laden path cannot escape
  // the virtual filesystem, which is the only thing this can reach anyway.
  const path = resolvePath('/', requested)

  // Hidden entries are the site's easter eggs. They are kept out of the system
  // prompt, and blocked here too so a guessed path cannot reach them either.
  if (path.split('/').some((segment) => segment.startsWith('.'))) {
    return { result: `error: no such path: ${requested}` }
  }

  switch (name) {
    case 'list_dir':
      return { result: describe(root, path) }

    case 'read_file': {
      const node = lookup(root, path)
      if (!node) return { result: `error: no such file: ${requested}` }
      if (isDir(node)) return { result: `error: ${requested} is a directory` }
      return { result: node.content }
    }

    case 'open_editor': {
      const node = lookup(root, path)
      if (!node) return { result: `error: no such file: ${requested}` }
      if (isDir(node)) return { result: `error: ${requested} is a directory` }
      return {
        result: `Opened ${node.path} in the editor on the visitor’s screen. Say one sentence about what it shows.`,
        action: { kind: 'open_editor', path: node.path },
      }
    }

    default:
      return { result: `error: unknown tool ${name}` }
  }
}

/**
 * Tools offered on a given surface.
 *
 * `open_editor` is withheld on the plain site: there is no editor window
 * there, so offering it invites a call that can only be a no-op.
 */
export function toolsFor(surface: 'terminal' | 'page'): ToolSchema[] {
  return surface === 'page'
    ? ALL_TOOLS.filter((tool) => tool.function.name !== 'open_editor')
    : ALL_TOOLS
}
