import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { endpoint, ref } from '../.codex/labdesk-mcp/oauth.js'
import { tools } from '../.codex/labdesk-mcp/server.js'
import { verify, reportError } from '../.codex/labdesk-mcp/check.js'

// The global Codex CLI may ignore workspace config when listing servers.
// Override both entries for this process without editing the user's settings.
const name = 'it_lab'
const args = [
  '--use-system-ca',
  fileURLToPath(new URL('../.codex/labdesk-mcp/stdio.js', import.meta.url)),
]
const overrides = [
  '-c',
  'mcp_servers.supabase.enabled=false',
  '-c',
  'mcp_servers.supabase.url=' + endpoint,
  '-c',
  'mcp_servers.' + name + '.command=node',
  '-c',
  'mcp_servers.' + name + '.args=' + JSON.stringify(args),
  '-c',
  'mcp_servers.' + name + '.env_vars=["LOCALAPPDATA","SystemRoot"]',
  '-c',
  'mcp_servers.' + name + '.startup_timeout_sec=45',
  '-c',
  'mcp_servers.' + name + '.enabled_tools=' + JSON.stringify(tools),
]
const win = process.platform === 'win32'
const entry = join(process.env.APPDATA || '', 'npm/node_modules/@openai/codex/bin/codex.js')
const npmCli = win && process.env.APPDATA && existsSync(entry)
const bin = npmCli ? process.execPath : win ? 'codex.exe' : 'codex'
function cli(args, interactive = false) {
  const result = spawnSync(bin, [...(npmCli ? [entry] : []), ...overrides, ...args], {
    encoding: 'utf8',
    stdio: interactive ? 'inherit' : 'pipe',
  })
  if (result.error) throw result.error
  if (interactive) return result.status ?? 1
  if (result.status !== 0) throw new Error('Unable to verify Codex MCP configuration. Stopping.')
  return JSON.parse(result.stdout)
}
const action = process.argv[2] || 'check'
const servers = cli(['mcp', 'list', '--json'])
const active = servers.filter(
  (s) =>
    s.enabled && (s.name === name || /supabase/i.test(s.name) || /supabase/i.test(s.transport?.url)),
)
const server = cli(['mcp', 'get', name, '--json'])
if (
  active.length !== 1 ||
  active[0].name !== name ||
  !server.enabled ||
  server.transport.type !== 'stdio' ||
  server.transport.command !== 'node' ||
  JSON.stringify(server.transport.args) !== JSON.stringify(args) ||
  server.transport.bearer_token_env_var ||
  JSON.stringify(server.enabled_tools) !== JSON.stringify(tools)
)
  throw new Error('Unexpected Supabase MCP server, URL, auth mode or tool list. Stopping.')
if (!['check', 'login', 'open'].includes(action)) throw new Error('Unknown MCP action')
console.log('Isolated Codex server', name, ref, 'read-only')
try {
  await verify(server.transport, action === 'login')
  if (action === 'open') process.exitCode = cli([], true)
} catch (error) {
  reportError(error)
}
