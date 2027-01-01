import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const url = new URL('http://127.0.0.1:5173/')

async function isLabDeskRunning() {
  try {
    const response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(2500),
    })
    return response.ok && (await response.text()).includes('<meta name="labdesk-mode" content="offline">')
  } catch {
    return false
  }
}

if (await isLabDeskRunning()) {
  console.log(`LabDesk is already running in local mode. Open ${url.href}`)
} else {
  // Use Vite's CLI so its normal project lock and port checks still apply.
  const vite = new URL('./bin/vite.js', import.meta.resolve('vite/package.json'))
  const result = spawnSync(process.execPath, [
    fileURLToPath(vite), '--mode', 'offline', '--host', url.hostname,
    '--port', url.port, '--strictPort', ...process.argv.slice(2),
  ], { stdio: 'inherit' })
  if (result.error) throw result.error
  process.exitCode = result.status ?? 1
}
