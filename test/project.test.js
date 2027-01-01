import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkLink, projectKey } from '../scripts/project-config.js'
import { projectFetch, projectRef, projectUrl } from '../src/project.js'
import { labs } from '../src/engine/catalog.js'
import { fit, take } from '../src/engine/rig.js'
import { fixtures, plan } from '../src/engine/wiring.js'

test('draft migration metadata matches LabDesk without executing SQL', () => {
  const sql = readFileSync('supabase/migrations/202612290001_labdesk.sql', 'utf8')
  assert.ok(sql.includes('project_ref = ' + projectRef))
  const values = Object.fromEntries(
    [...sql.matchAll(/(\w+) constant jsonb:='([^']+)'/g)].map(([, key, text]) => [
      key,
      JSON.parse(text),
    ]),
  )
  const fields = (index) => Object.fromEntries(Object.entries(labs).map(([id, lab]) => [id, lab[index]]))
  assert.deepEqual(values.titles, fields(5))
  assert.deepEqual(values.durations, fields(4))
  assert.deepEqual(values.components, fit)
  assert.deepEqual(new Set(take), new Set(values.components))
  for (const id of Object.keys(labs)) assert.ok(sql.includes("when '" + id + "' then"))
  for (const id of Object.keys(fixtures)) assert.ok(sql.includes("'" + id + "'"))
  assert.ok(sql.includes("jsonb_array_length(w#>'{room,cables}')=" + plan.length))
  assert.doesNotMatch(sql, /postgres(?:ql)?:\/\/|\bdblink\b|\bforeign server\b|\bhttp_post\b/i)
})

test('cloud builds reject absent or mismatched projects and unverified keys', () => {
  assert.equal(projectUrl, 'https://txbtnravlqseugsulzdk.supabase.co')
  const env = {
    VITE_SUPABASE_URL: projectUrl,
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_invalid',
  }
  for (const mode of ['development', 'production']) {
    assert.throws(() => projectKey(mode, {}), /VITE_SUPABASE_URL/)
    assert.throws(
      () =>
        projectKey(mode, {
          ...env,
          VITE_SUPABASE_URL: 'https://example.invalid',
        }),
      /URL/,
    )
    assert.throws(() => projectKey(mode, env), /PUBLISHABLE_KEY/)
    assert.throws(
      () => projectKey(mode, { ...env, VITE_SUPABASE_PUBLISHABLE_KEY: 'private' }),
      /PUBLISHABLE_KEY/,
    )
  }
  assert.equal(projectKey('offline', env), '')
  assert.equal(checkLink('supabase/no-such-link'), false)
  assert.throws(() => checkLink('package.json'), /different project/)
})

test('client transport rejects other origins and blocks redirect following', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response())
  assert.throws(() => projectFetch(projectUrl + '.invalid/auth/v1/user'), /destination/)
  assert.throws(() => projectFetch('http://' + new URL(projectUrl).hostname), /destination/)
  await projectFetch(new Request(projectUrl + '/rest/v1/lab_progress'), {
    redirect: 'follow',
  })
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'error')
})

test('workspace MCP is scoped to the same project with read-only access', () => {
  const vscode = JSON.parse(readFileSync('.vscode/mcp.json', 'utf8'))
  const codex = readFileSync('.codex/config.toml', 'utf8')
  const expected =
    'https://mcp.supabase.com/mcp?project_ref=' +
    projectRef +
    '&read_only=true&features=database,development'
  const server = vscode.servers.it_lab
  assert.equal(server.type, 'stdio')
  assert.equal(server.command, 'node')
  assert.ok(server.args.at(-1).endsWith('/.codex/labdesk-mcp/stdio.js'))
  assert.match(codex, /\[mcp_servers\.supabase\]\s+enabled = false/)
  assert.ok(codex.includes('[mcp_servers.it_lab]'))
  assert.ok(codex.includes('.codex/labdesk-mcp/stdio.js'))
  assert.ok(codex.includes(expected))
  const provider = readFileSync('.codex/labdesk-mcp/oauth.js', 'utf8')
  assert.ok(provider.includes(projectRef))
  assert.ok(provider.includes('read_only=true&features=database,development'))
  assert.doesNotMatch(codex, /execute_sql|apply_migration|bearer_token_env_var/)
})
