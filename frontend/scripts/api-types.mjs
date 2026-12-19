import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const source = fileURLToPath(new URL('../../docs/api/openapi.json', import.meta.url))
const target = join(root, 'src/shared/api/openapi.d.ts')
const cli = join(root, 'node_modules/openapi-typescript/bin/cli.js')
const header =
  '/* Generated from docs/api/openapi.json by openapi-typescript. Do not edit manually. */\n'
const check = process.argv.includes('--check')

function generate(output) {
  execFileSync(process.execPath, [cli, source, '-o', output], { cwd: root, stdio: 'pipe' })
  const contents = readFileSync(output, 'utf8')
  writeFileSync(output, header + contents)
}

if (check) {
  const dir = mkdtempSync(join(tmpdir(), 'hikma-openapi-'))
  try {
    const output = join(dir, 'openapi.d.ts')
    generate(output)
    const actual = readFileSync(output, 'utf8')
    const expected = readFileSync(target, 'utf8')
    if (actual !== expected) {
      console.error(
        'Generated OpenAPI types are stale. Run `npm run api:generate` and review the diff.',
      )
      process.exitCode = 1
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
} else {
  mkdirSync(join(root, 'src/shared/api'), { recursive: true })
  generate(target)
}
