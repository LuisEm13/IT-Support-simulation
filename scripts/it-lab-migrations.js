import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { read, decoded, origin } from '../.codex/labdesk-mcp/server.js'
import { catalog } from './catalog.js'
const folder = 'supabase/migrations/'
export function review() {
  return readdirSync(folder)
    .filter((n) => n.endsWith('.sql'))
    .sort()
    .map((file, i) => {
      if (
        !file.startsWith(String(202612290001 + i) + '_labdesk') ||
        !/^\d+_labdesk(_[a-z]+)?\.sql$/.test(file)
      )
        throw Error('Unexpected migration sequence')
      const sql = readFileSync(folder + file, 'utf8').replaceAll('\r\n', '\n')
      if (
        !sql.includes('project_ref = txbtnravlqseugsulzdk') ||
        /\b(drop\s+(?:table|schema|database|function|policy)|truncate|delete\s+from|dblink|foreign server|http_post|disable row level security|alter role|alter system)\b/i.test(
          sql,
        )
      )
        throw Error('Migration needs manual review')
      const digest = createHash('sha256').update(sql).digest('hex')
      return { sql, name: 'v' + file.slice(0, -4), digest }
    })
}
export async function apply(client, selected, digest) {
  if (origin !== 'https://txbtnravlqseugsulzdk.supabase.co') throw Error('Project mismatch')
  const list = review()
  const { counts, applied } = await catalog(client)
  const prior = new Set(applied.map((m) => m.name))
  if (
    !applied.length &&
    (counts.relations ||
      counts.functions ||
      counts.enrollment ||
      counts.buckets ||
      counts.object_policies ||
      counts.accounts)
  )
    throw Error('Existing objects')
  if (applied.length >= list.length || !list.slice(0, applied.length).every((m) => prior.has(m.name)))
    throw Error('Check migration history')
  const { sql, name, digest: expected } = list[applied.length]
  if (name !== selected || expected !== digest) throw Error('Review SQL again')
  await read(client, 'get_project_url')
  const result = await client.callTool(
    { name: 'apply_migration', arguments: { name, query: sql } },
    undefined,
    { timeout: 120000 },
  )
  if (result.isError) {
    const safe = String(result.content?.[0]?.text || '').match(
      /(?:ERROR:|SQLSTATE|Failed to apply migration|permission denied|syntax error|already exists|no schema|transaction control|unsupported|invalid input|unexpected|not allowed|read.only|too long|does not exist|requires approval|confirmation|no access|timeout)[a-z0-9 .,:"_()-]{0,160}/gi,
    )
    console.error('Migration rejected', safe?.slice(0, 3) || 'Check permission or history')
    throw Error('Database verification failed')
  }
  const history = decoded(await read(client, 'list_migrations'))
  const row = (history.migrations ?? history).find((m) => m.name === name)
  if (!row) throw Error('Database verification failed')
  console.log('Verified in it_lab history', name, row.version)
}
