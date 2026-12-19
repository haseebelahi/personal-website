/**
 * The command contract.
 *
 * A command is a pure-ish function from context to output. Anything a command
 * needs to change about the world outside its own output — the working
 * directory, the screen, a window — it requests through `effects`, which the
 * Terminal component supplies. That keeps commands testable without a DOM.
 */

import type { VDir } from '../vfs/types.ts'
import type { CommandResult } from './output.ts'

export type ThemeName = 'dark' | 'light' | 'retro'

/**
 * The two assistant skins. Same route, same model, same tools — only the
 * chrome differs, which is the whole joke.
 */
export type AgentName = 'claude' | 'codex'

/** A GUI app the terminal should open. */
export interface WindowRequest {
  /** `code` floats in a draggable window; `nano` takes over the terminal. */
  app: 'code' | 'nano'
  /** Absolute VFS path of the file to open. */
  path: string
  /** Where the window should sit so it does not cover the conversation. */
  placement?: 'center' | 'dock-right'
  /** `ai` opens on Preview with the Explorer collapsed; `shell` is `code`. */
  origin?: 'ai' | 'shell'
}

export interface ShellEffects {
  setCwd(path: string): void
  clearScreen(): void
  setTheme(theme: ThemeName): void
  openWindow(request: WindowRequest): void
  /** Types text into the prompt without running it. */
  typeIntoPrompt(text: string): void
  /** Opens a URL in a new tab. */
  openUrl(url: string): void
  /**
   * Hands the prompt over to an assistant until the visitor exits.
   * An initial question, if given, is asked immediately.
   */
  startChat(agent: AgentName, question?: string): void
  /** Leaves the terminal for the plain-page version, remembering the choice. */
  leaveTerminal(): void
}

export interface ShellEnv {
  theme: ThemeName
  /** Directory `cd -` returns to. */
  oldpwd: string
  /** Commands run this session, oldest first. */
  history: string[]
  /** Viewport width in CSS pixels; used to decide `ls` column count. */
  viewportWidth: number
  /** Below this, GUI apps refuse to open. */
  guiMinWidth: number
  /** Epoch ms when the session started, for `neofetch` uptime. */
  startedAt: number
}

export interface CommandContext {
  /** The name the command was invoked as, for error messages and aliases. */
  name: string
  /** Arguments, excluding the command name. */
  argv: string[]
  cwd: string
  root: VDir
  /** Text piped in, or `null` when the command starts a pipeline. */
  stdin: string | null
  env: ShellEnv
  effects: ShellEffects
  /** Every registered command, for `help` and completion. */
  registry: CommandRegistry
}

export interface Command {
  name: string
  /** One line, shown by `help`. */
  summary: string
  /** Usage string, shown by `help <name>` and on a usage error. */
  usage?: string
  /** Longer prose for `help <name>`. */
  details?: string
  aliases?: string[]
  /** Hidden from `help` — easter eggs and internals. */
  hidden?: boolean
  /** Custom completions for the argument at `index`; paths by default. */
  complete?: (ctx: CompletionContext) => string[]
  /** Set when the command completes paths rather than words. */
  completesPaths?: boolean
  run(ctx: CommandContext): CommandResult | Promise<CommandResult>
}

export interface CompletionContext {
  /** The partial word being completed. */
  word: string
  /** Zero-based index of the word within the argument list. */
  index: number
  cwd: string
  root: VDir
}

export class CommandRegistry {
  private readonly byName = new Map<string, Command>()

  constructor(commands: Command[] = []) {
    for (const command of commands) this.register(command)
  }

  register(command: Command): void {
    this.byName.set(command.name, command)
    for (const alias of command.aliases ?? []) this.byName.set(alias, command)
  }

  get(name: string): Command | undefined {
    return this.byName.get(name)
  }

  /** Canonical commands, deduped across aliases, in alphabetical order. */
  all(): Command[] {
    const unique = new Set(this.byName.values())
    return [...unique].sort((a, b) => a.name.localeCompare(b.name))
  }

  /** Every invokable name, including aliases — used for completion. */
  names(): string[] {
    return [...this.byName.keys()].sort()
  }

  visible(): Command[] {
    return this.all().filter((command) => !command.hidden)
  }
}
