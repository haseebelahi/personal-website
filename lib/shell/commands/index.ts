/**
 * The command table. Everything the shell can run is registered here.
 */

import { CommandRegistry } from '../registry.ts'
import type { Command } from '../registry.ts'
import { claude, codex } from './ai.ts'
import { code, nano } from './apps.ts'
import { cat, cd, ls, pwd, tree } from './fs.ts'
import { clear, help, history, open, whoami } from './meta.ts'
import { exitCmd, rm, sl, sudo, vim } from './eggs.ts'
import { gui } from './gui.ts'
import { resume } from './resume.ts'
import { neofetch } from './system.ts'
import { theme } from './theme.ts'
import { echo, grep, head, tail, wc } from './text.ts'
import { about, contact, experience, projects } from './words.ts'

export const COMMANDS: Command[] = [
  // Friendly word commands — the vocabulary a non-technical visitor guesses.
  about,
  projects,
  experience,
  contact,
  // Filesystem
  ls,
  cd,
  pwd,
  cat,
  tree,
  // Assistants
  claude,
  codex,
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
  resume,
  theme,
  gui,
  // Easter eggs — hidden from `help` on purpose.
  sudo,
  rm,
  vim,
  exitCmd,
  sl,
]

export function createRegistry(extra: Command[] = []): CommandRegistry {
  return new CommandRegistry([...COMMANDS, ...extra])
}
