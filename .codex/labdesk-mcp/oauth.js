import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { auth } from '@modelcontextprotocol/sdk/client/auth.js'

export const ref = 'txbtnravlqseugsulzdk'
// Only the explicit deployment entry point can request a separate grant.
// The regular Codex and VS Code transports continue to use the read-only login.
const maintenance = !!process.argv[1] && pathToFileURL(process.argv[1]).href === new URL('./setup.js',import.meta.url).href
// Only the explicit release command can ask for Edge access. Keep this login
// separate from both the read-only editor and database-only setup grants.
const release = maintenance && process.argv.includes('--edge')
export const endpoint =
  'https://mcp.supabase.com/mcp?project_ref=' + ref + (maintenance ? '&features=database,development' : '&read_only=true&features=database,development') + (release ? ',functions' : '')
const issuer = 'https://api.supabase.com'
const metadata = 'https://mcp.supabase.com/.well-known/oauth-protected-resource/mcp'
const scope = 'organizations:read projects:read database:read' + (maintenance ? ' database:write' : '') + (release ? ' edge_functions:read edge_functions:write' : '')
const file = () => join(process.env.LOCALAPPDATA, 'LabDesk', ref + (release ? '.release' : maintenance ? '.setup' : '') + '.oauth.dpapi')
export const signedInBefore = () => existsSync(file())
const ps = (command, input) => {
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const r = spawnSync(
    shell,
    ['-NoProfile', '-NonInteractive', '-Command', "$ErrorActionPreference='Stop';" + command],
    {
      input,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 15000,
    },
  )
  if (r.status !== 0) throw new Error('Windows user session unavailable')
  return r.stdout.trim()
}

// Only ciphertext is stored, under the signed-in Windows user. Neither
// credentials nor authorization URLs are placed on a command line.
function protect(input, decrypt) {
  return ps(
    'Add-Type -AssemblyName System.Security; $data=[Convert]::FromBase64String([Console]::In.ReadToEnd());' +
      '$result=[System.Security.Cryptography.ProtectedData]::' +
      (decrypt ? 'Unprotect' : 'Protect') +
      "($data,[Text.Encoding]::UTF8.GetBytes('labdesk-" +
      ref +
      "'),'CurrentUser');[Console]::Out.Write([Convert]::ToBase64String($result))",
    input,
  )
}
function store(record) {
  const ciphertext = protect(Buffer.from(JSON.stringify(record)).toString('base64'), false)
  mkdirSync(join(process.env.LOCALAPPDATA, 'LabDesk'), { recursive: true })
  const temp = file() + '.' + randomUUID()
  writeFileSync(temp, ciphertext, { flag: 'wx' })
  renameSync(temp, file())
}
export function load() {
  if (!signedInBefore()) return {}
  const record = JSON.parse(
    Buffer.from(protect(readFileSync(file(), 'utf8'), true), 'base64').toString('utf8'),
  )
  if (
    record.ref !== ref ||
    new URL(record.tokens.issuer).origin !== issuer ||
    new URL(record.client.issuer).origin !== issuer
  )
    throw new Error('Wrong OAuth binding')
  return record
}

const allowed = new Set([
  metadata,
  issuer + '/.well-known/oauth-authorization-server',
  issuer + '/platform/oauth/apps/register',
  issuer + '/v1/oauth/token',
  endpoint,
])
export async function request(input, init = {}) {
  const url = new URL(input instanceof Request ? input.url : input)
  if (!allowed.has(url.href)) throw new Error('Unexpected OAuth or MCP destination')
  const headers = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined))
  headers.set('Accept-Encoding', 'gzip')
  const response = await fetch(input, {
    ...init,
    headers,
    redirect: 'error',
    signal: init.signal ?? AbortSignal.timeout(20000),
  })
  if (url.href !== endpoint && !response.ok)
    console.error('OAuth endpoint', url.pathname, 'HTTP', response.status)
  return response
}

export async function authorize(record, interactive = false) {
  if (!interactive && !record.tokens?.refresh_token) throw new Error('Login required')
  let callback,
    verifier,
    timer,
    receive,
    redirectUrl = record.redirectUrl
  const state = randomUUID()
  if (interactive) {
    callback = createServer((req, res) => {
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      const url = new URL(req.url, redirectUrl)
      if (
        req.method !== 'GET' ||
        req.headers.host !== new URL(redirectUrl).host ||
        url.origin + url.pathname !== redirectUrl ||
        url.searchParams.get('state') !== state ||
        !receive
      ) {
        res.writeHead(400).end('Invalid callback.')
        return
      }
      const code = url.searchParams.get('code')
      res.end(
        code
          ? 'LabDesk received the authorization code. Return to Codex for verification.'
          : 'Sign-in was not approved.',
      )
      receive(code)
      receive = null
    })
    await new Promise((resolve, reject) =>
      callback.once('error', reject).listen(0, '127.0.0.1', resolve),
    )
    redirectUrl = 'http://127.0.0.1:' + callback.address().port + '/callback'
  }
  const provider = {
    redirectUrl,
    clientMetadata: {
      client_name: release ? 'LabDesk Itlabproject release' : maintenance ? 'LabDesk Itlabproject migrations' : 'LabDesk read-only MCP',
      redirect_uris: [redirectUrl],
      token_endpoint_auth_method: 'client_secret_basic',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      scope,
    },
    state: () => state,
    clientInformation: () => record.client,
    saveClientInformation: interactive
      ? (x) => {
          record.client = x
        }
      : undefined,
    tokens: () => record.tokens,
    saveTokens: (x) => {
      record.tokens = { ...x, refresh_token: x.refresh_token || record.tokens?.refresh_token }
      record.expiresAt = Date.now() + (x.expires_in || 3600) * 1000
      record.ref = ref
      record.redirectUrl = redirectUrl
      store(record)
    },
    saveCodeVerifier: (x) => {
      verifier = x
    },
    codeVerifier: () => verifier,
    redirectToAuthorization: (url) => {
      if (!interactive) throw new Error('Login required')
      if (
        url.origin + url.pathname !== issuer + '/v1/oauth/authorize' ||
        url.searchParams.get('state') !== state ||
        url.searchParams.get('redirect_uri') !== redirectUrl ||
        url.searchParams.get('scope') !== scope ||
        url.searchParams.get('code_challenge_method') !== 'S256'
      )
        throw new Error('Unexpected OAuth consent request')
      ps('$uri=[Console]::In.ReadToEnd(); Start-Process -FilePath $uri', url.href)
      console.error(
        'Supabase browser approval requested for LabDesk. Waiting for the loopback callback.',
      )
    },
  }
  const options = {
    serverUrl: new URL(endpoint),
    scope,
    resourceMetadataUrl: new URL(metadata),
    fetchFn: request,
  }
  try {
    const received = interactive
      ? new Promise((resolve) => {
          receive = resolve
        })
      : null
    const result = await auth(provider, options)
    if (result === 'REDIRECT' && interactive) {
      const code = await Promise.race([
        received,
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(null), 300000)
        }),
      ])
      if (!code) throw new Error('Sign-in declined or timed out')
      if ((await auth(provider, { ...options, authorizationCode: code })) !== 'AUTHORIZED')
        throw new Error('Login required')
    } else if (result !== 'AUTHORIZED') throw new Error('Login required')
    return record
  } finally {
    clearTimeout(timer)
    callback?.close()
  }
}

export function explain(error) {
  // Never print raw server responses, callback URLs or credential store errors.
  const message = String(error?.message || '')
  const safe = [
    'Wrong OAuth binding',
    'Windows user session unavailable',
    'Unexpected OAuth or MCP destination',
    'Unexpected OAuth consent request',
    'Login required',
    'Sign-in declined or timed out',
    'Project mismatch',
    'Database verification failed',
    'No read tools',
    'MCP login rejected',
    'Missing scope',
    'MCP project identity unavailable',
  ]
  const code = error?.cause?.code
  return safe.includes(message)
    ? message
    : ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'ECONNRESET', 'ETIMEDOUT', 'HPE_INVALID_CHUNK_SIZE'].includes(
          code,
        )
      ? code
      : /invalid.grant/i.test(message)
        ? 'OAuth grant rejected'
        : /invalid.client/i.test(message)
          ? 'OAuth client rejected'
          : /scope/i.test(message)
            ? 'OAuth scope rejected'
            : /discover|metadata/i.test(message)
              ? 'OAuth metadata discovery failed'
              : /timeout/i.test(message)
                ? 'Connection timed out'
                : 'Unable to complete the LabDesk MCP request'
}
