/**
 * The command table. Everything the shell can run is registered here.
 */

import { CommandRegistry } from '../registry.ts'
import type { Command } from '../registry.ts'
import { claude, codex, exitCommand } from './ai.ts'
import { code, nano } from './apps.ts'
import { cat, cd, ls, pwd, tree } from './fs.ts'
import { clear, help, history, open, whoami } from './meta.ts'
import { neofetch } from './system.ts'
import { echo, grep, head, tail, wc } from './text.ts'

export const COMMANDS: Command[] = [
  // Filesystem
  ls,
  cd,
  pwd,
  cat,
  tree,
  // Assistants
  claude,
  codex,
  exitCommand,
  // Apps
  code,
  nano,
  // Text
  grep,
  head,
  tail,
  wc,
  echo,
  // Shell
  help,
  clear,
  history,
  whoami,
  open,
  neofetch,
]

export function createRegistry(extra: Command[] = []): CommandRegistry {
  return new CommandRegistry([...COMMANDS, ...extra])
}
