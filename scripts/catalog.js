import { read, decoded } from '../.codex/labdesk-mcp/server.js'
const inventory = `select
(select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','lab_private') and relkind in ('r','v','m','p','f')) as relations,
(select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','lab_private') and (proname like 'lab_%' or n.nspname='lab_private')) as functions,
(select count(*)::int from pg_trigger where tgrelid='auth.users'::regclass and tgname like 'lab_%') as enrollment,
(select count(*)::int from storage.buckets where id in ('profile-avatars','lab-attachments','certificates','simulation-assets')) as buckets,
(select count(*)::int from pg_policies where schemaname='storage' and tablename='objects') as object_policies,
(select count(*)::int from auth.users) as accounts,
(select count(*)::int from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and relrowsecurity) as rls,
(select count(*)::int from pg_policies where schemaname='public') as policies,
(select count(*)::int from pg_constraint where connamespace='public'::regnamespace and contype='f') as foreign_keys`
export async function catalog(client) {
  await read(client, 'get_project_url')
  const data = decoded(await client.callTool({ name: 'execute_sql', arguments: { query: inventory } }))
  const body = data.result ?? data
  const rows = Array.isArray(body)
    ? body
    : JSON.parse(String(body).match(/\[\s*\{[\s\S]*\}\s*\]/)?.[0] || '[]')
  if (!Number.isInteger(rows[0]?.rls)) throw new Error('Database verification failed')
  const history = decoded(await read(client, 'list_migrations'))
  const applied = history.migrations ?? history
  if (!Array.isArray(applied)) throw new Error('Database verification failed')
  console.log(
    'Catalog',
    rows[0],
    'History',
    applied.map((row) => row.name),
  )
  return { counts: rows[0], applied }
}
