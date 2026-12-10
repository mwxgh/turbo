/**
 * Turn a fresh copy of this base into a new project.
 *
 *   pnpm template:init --name acme-portal [--title "Acme Portal"] [--scope @acme] [--dry-run]
 *
 *   --name            kebab-case project name: root package, Docker Compose project, image tags,
 *                     Expo slug/scheme, JWT issuer (replaces "turbo-base")
 *   --title           display name in the web/mobile UI (default: from --name, "Acme Portal")
 *   --scope           npm scope of the internal packages (replaces "@repo/" everywhere, lockfile included)
 *   --dry-run         print what would change, touch nothing
 *   --force           run on a dirty git working tree
 *
 * New features afterwards: `pnpm gen resource` / `pnpm gen package`.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

const ROOT = path.resolve(import.meta.dirname, '..')

const { values: args } = parseArgs({
  options: {
    name: { type: 'string' },
    title: { type: 'string' },
    scope: { type: 'string' },
    'dry-run': { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

const DRY = args['dry-run']
const log = (message: string) =>
  console.log(DRY ? `[dry-run] ${message}` : message)

function fail(message: string): never {
  console.error(`✖ ${message}`)
  process.exit(1)
}

function sh(command: string, commandArgs: string[], cwd = ROOT): string {
  return execFileSync(command, commandArgs, { cwd, encoding: 'utf8' })
}

const abs = (file: string) => path.join(ROOT, file)
const read = (file: string) => readFileSync(abs(file), 'utf8')
function write(file: string, content: string) {
  if (!DRY) writeFileSync(abs(file), content)
}

/** Tracked text files (binary files and the generated Prisma types are skipped). */
function trackedTextFiles(): string[] {
  const binary = /\.(png|jpe?g|gif|ico|webp|woff2?|ttf|otf|pdf|zip|db)$/i
  return sh('git', ['ls-files', '-z'])
    .split('\0')
    .filter((f) => f && !binary.test(f) && existsSync(abs(f)))
}

/** Replace literal strings in every tracked text file; returns the files changed. */
function replaceEverywhere(pairs: [from: string, to: string][]): string[] {
  const changed: string[] = []
  for (const file of trackedTextFiles()) {
    const before = read(file)
    let after = before
    for (const [from, to] of pairs) after = after.split(from).join(to)
    if (after !== before) {
      write(file, after)
      changed.push(file)
    }
  }
  return changed
}

// --- Main -----------------------------------------------------------------

function main() {
  if (args.help) {
    console.log(
      readFileSync(import.meta.filename, 'utf8')
        .split('*/')[0]!
        .replace(/^\/\*\*?|^ \* ?/gm, ''),
    )
    return
  }

  if (!args.name && !args.scope)
    fail('Nothing to do: pass --name and/or --scope (--help)')
  if (args.name && !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(args.name))
    fail(`--name must be kebab-case, got "${args.name}"`)
  if (args.scope && !/^@[a-z0-9][a-z0-9-._]*$/.test(args.scope))
    fail(`--scope must look like @acme, got "${args.scope}"`)
  if (!args.force && !DRY && sh('git', ['status', '--porcelain']).trim())
    fail('Working tree is not clean: commit or stash first (or --force)')

  const touched = new Set<string>()

  // 1. Project name + display title
  if (args.name) {
    const title =
      args.title ??
      args.name
        .split('-')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ')
    const files = replaceEverywhere([
      ['turbo-base', args.name],
      ['turbobase', args.name.replaceAll('-', '')],
      ['Turborepo base', title],
      ['Turbo Base', title],
    ])
    log(
      `Rename turbo-base → ${args.name}, title → "${title}" (${files.length} files)`,
    )
    for (const file of files) touched.add(file)
  }

  // 2. Package scope (lockfile included, so the install below stays frozen-compatible)
  if (args.scope && args.scope !== '@repo') {
    const files = replaceEverywhere([['@repo/', `${args.scope}/`]])
    log(`Scope @repo/ → ${args.scope}/ (${files.length} files)`)
  }

  if (DRY) return

  // 3. Refresh install state, generated code and formatting
  console.log('pnpm install …')
  sh('pnpm', ['install', '--prefer-offline'])
  const formattable = [...touched].filter(
    (f) => existsSync(abs(f)) && /\.(ts|tsx|js|mjs|json|ya?ml|md)$/.test(f),
  )
  if (formattable.length)
    sh('pnpm', [
      'exec',
      'prettier',
      '--write',
      '--log-level=warn',
      ...formattable,
    ])

  console.log(`
✔ Done. Next:
  1. Review: git status && git diff
  2. Check: pnpm turbo run build lint check-types test
  3. Update README.md / docs/ for the new project, then commit.
  New features: pnpm gen resource · new packages: pnpm gen package`)
}

main()
