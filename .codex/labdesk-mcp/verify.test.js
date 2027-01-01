import test from 'node:test'
import assert from 'node:assert/strict'
import { read, verifyIdentity, verifyDatabase, tools } from './server.js'
import { request, endpoint } from './oauth.js'

test('scope and identity are fixed before accessing the database', async () => {
  const u = new URL(endpoint)
  assert.equal(u.origin, 'https://mcp.supabase.com')
  assert.equal(u.searchParams.get('project_ref'), 'txbtnravlqseugsulzdk')
  assert.equal(u.searchParams.get('read_only'), 'true')
  assert.throws(() => verifyIdentity({ structuredContent: { url: 'https://example.invalid' } }))
  assert.doesNotThrow(() =>
    verifyIdentity({ structuredContent: { url: 'https://txbtnravlqseugsulzdk.supabase.co' } }),
  )
  await assert.rejects(request('https://example.invalid'), /Unexpected/)
})

test('empty public catalog is valid, malformed results and error responses are not', () => {
  assert.equal(verifyDatabase({ structuredContent: { tables: [] } }), 0)
  assert.throws(() => verifyDatabase({ isError: true, structuredContent: { tables: [] } }))
  assert.throws(() => verifyDatabase({ content: [{ type: 'text', text: 'unauthorized' }] }))
})

test('only permitted reads reach the upstream client', async () => {
  assert.deepEqual(tools, ['get_project_url', 'list_tables', 'list_migrations', 'list_extensions'])
  const calls = []
  const client = {
    callTool: async (msg) => {
      calls.push(msg)
      return { structuredContent: { tables: [] } }
    },
  }
  await assert.rejects(read(client, 'execute_sql'))
  await assert.rejects(read(client, 'apply_migration'))
  await read(client, 'list_tables')
  assert.deepEqual(calls, [{ name: 'list_tables', arguments: { schemas: ['public'], verbose: false } }])
})
