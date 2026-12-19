import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const vite = join(root, 'node_modules/vite/bin/vite.js')
const env = {
  ...process.env,
  VITE_API_BASE_URL: process.env.VITE_API_BASE_URL || 'http://127.0.0.1:3100',
}

function run(args) {
  return spawn(process.execPath, [vite, ...args], { cwd: root, stdio: 'inherit', env })
}

const build = run(['build'])
build.on('error', (error) => {
  console.error(error)
  process.exit(1)
})
build.on('exit', (code) => {
  if (code !== 0) process.exit(code ?? 1)
  const preview = run(['preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'])
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => preview.kill(signal))
  }
  preview.on('exit', (previewCode) => process.exit(previewCode ?? 0))
})
