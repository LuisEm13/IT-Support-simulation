import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { read, decoded, origin } from '../.codex/labdesk-mcp/server.js'

// Explicit deployment entry point in it_lab setup only. The interactive
// editor still has the original four read tools.
const slug = 'lab-customer'
const checks = `select
 to_regclass('public.lab_ai_usage') is not null as usage_table,
 (select count(*)::int from pg_proc where pronamespace='public'::regnamespace and proname in ('lab_ai_finish','lab_ai_reserve')) as procedures,
 (select count(*)::int from pg_policies where schemaname='public' and tablename='lab_ai_usage' and policyname='read_own') as own_read,
 (select count(*)::int from pg_indexes where schemaname='public' and tablename='lab_ai_usage') as indexes,
 (select count(*)::int from pg_class where relnamespace='public'::regnamespace and relname='lab_ai_usage' and relrowsecurity) as rls,
 (select count(*)::int from pg_proc where pronamespace='public'::regnamespace and proname in ('lab_ai_finish','lab_ai_reserve') and has_function_privilege('service_role',oid,'EXECUTE') and not has_function_privilege('authenticated',oid,'EXECUTE') and not has_function_privilege('anon',oid,'EXECUTE')) as private_rpc`

export function customerBundle() {
  const files = ['index.ts', 'handler.js', 'provider.js'].map((name) => ({
    name,
    content: readFileSync('supabase/functions/lab-customer/' + name, 'utf8').replaceAll('\r\n', '\n'),
  }))
  const digest = createHash('sha256').update(JSON.stringify(files)).digest('hex')
  return { files, digest }
}

async function checkIdentity(client) {
  if (origin !== 'https://txbtnravlqseugsulzdk.supabase.co') throw Error('Project mismatch')
  await read(client, 'get_project_url')
}
async function status(client) {
  const result = decoded(await client.callTool({ name: 'list_edge_functions', arguments: {} }))
  const functions = Array.isArray(result) ? result : result.functions
  if (!Array.isArray(functions)) throw Error('Database verification failed')
  return functions.find((f) => f.slug === slug || f.name === slug)
}

export async function inspectRelease(client) {
  await checkIdentity(client)
  const out = decoded(await client.callTool({ name: 'execute_sql', arguments: { query: checks } }))
  const data = out.result ?? out
  const rows = Array.isArray(data)
    ? data
    : JSON.parse(String(data).match(/\[\s*\{[\s\S]*?\}\s*\]/)?.[0] || '[]')
  if (rows.length !== 1) throw Error('Database verification failed')
  const row = rows[0]
  console.log('Conversation schema', row)
  const current = await status(client)
  const spec = (await client.listTools()).tools.find((t) => t.name === 'deploy_edge_function')
  console.log('Edge deployment parameters', Object.keys(spec?.inputSchema.properties || {}))
  console.log(
    slug,
    current?.status ?? 'absent',
    current?.version ?? '',
    'verify_jwt',
    current?.verify_jwt,
  )
  return {
    current,
    ready: !!(
      row.usage_table &&
      row.procedures === 2 &&
      row.own_read === 1 &&
      row.indexes >= 3 &&
      row.rls === 1 &&
      row.private_rpc === 2 &&
      spec
    ),
  }
}

export async function publishCustomer(client, reviewedDigest) {
  const { files, digest } = customerBundle()
  if (digest !== reviewedDigest) throw Error('Review the function bundle again')
  const { current, ready } = await inspectRelease(client)
  if (!ready || current) throw Error('Check deployment prerequisites or existing function')
  await checkIdentity(client)
  const response = await client.callTool(
    {
      name: 'deploy_edge_function',
      arguments: {
        name: slug,
        entrypoint_path: 'index.ts',
        verify_jwt: true,
        files,
      },
    },
    undefined,
    { timeout: 120000 },
  )
  if (response.isError) throw Error('Function deployment failed')
  const result = await status(client)
  if (result?.status !== 'ACTIVE' || result.verify_jwt === false)
    throw Error('Function verification failed')
  console.log(
    'Verified',
    slug,
    result.status,
    'version',
    result.version,
    'verify_jwt',
    result.verify_jwt,
  )
}
