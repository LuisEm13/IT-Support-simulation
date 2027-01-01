import { PGlite } from '@electric-sql/pglite'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createWorld, act } from '../src/engine/world.js'
import { grade } from '../src/engine/grading.js'

test('migration, enrollment, upserts, RLS boundaries, verification and revocation', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(`create schema auth;
 create role authenticated;
 create role anon;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to authenticated;
 `)
    await pg.exec(readFileSync('supabase/migrations/202612290001_labdesk.sql', 'utf8'))
    const [me, other, admin, id, key] = Array.from({ length: 5 }, () => crypto.randomUUID())
    await pg.exec(
      `insert into auth.users values ('${me}'),('${other}'),('${admin}'); update profiles set is_admin=true where id='${admin}';`,
    )
    const auth = (x) => pg.exec(`reset role;set role authenticated;set request.jwt.claim.sub='${x}'`)
    await auth(me)
    const rows = async (sql) => (await pg.query(sql)).rows
    const w = createWorld('network')
    for (const line of [
      'ipconfig /all',
      'ping 192.168.50.1',
      'nslookup portal.example.com',
      'ipconfig /renew',
      'nslookup portal.example.com',
      'ping portal.example.com',
    ])
      act(w, 'command', { line })
    const result = { ...grade(w), key, id: 'network', date: Date.now(), mode: 'Assessment' }
    assert.ok(result.passed)
    const state = {
      name: 'Test Student',
      latest: 'test',
      sessions: { test: { w, result, started: Date.now() - 30000, mode: 'Assessment' } },
      results: [result],
      certs: [{ attempt: key, id }],
    }
    const upsert = (user, s) =>
      pg.query(
        'insert into lab_progress(user_id,state) values($1,$2::jsonb) on conflict(user_id) do update set user_id=excluded.user_id,state=excluded.state',
        [user, JSON.stringify(s)],
      )
    await upsert(me, state)
    await upsert(me, state)
    assert.equal((await rows('select * from lab_results')).length, 1)
    assert.equal((await rows('select * from certificates')).length, 1)
    await assert.rejects(upsert(other, state))
    await assert.rejects(pg.exec('insert into certificates default values'))
    assert.equal((await rows('update profiles set is_admin=true returning *')).length, 0)
    assert.equal((await rows('update lab_settings set config=config returning *')).length, 0)
    await auth(other)
    assert.equal((await rows('select * from lab_progress')).length, 0)
    assert.equal((await rows('select * from lab_results')).length, 0)
    assert.equal((await rows('select * from profiles')).length, 1)
    const forged = structuredClone(state)
    forged.sessions.test.w.evidence = {}
    forged.certs[0].id = crypto.randomUUID()
    await upsert(other, forged)
    assert.equal((await rows('select * from certificates')).length, 0)
    await pg.exec('reset role;set role anon')
    await assert.rejects(rows('select * from certificates'))
    const issued = await (async () => {
      await auth(me)
      return (await rows('select id from certificates'))[0].id
    })()
    await pg.exec('reset role;set role anon')
    const verify = async () => (await rows(`select lab_verify('${issued}') as result`))[0].result
    assert.equal((await verify()).title, 'Network Troubleshooting Technician')
    await auth(admin)
    assert.equal((await rows('select * from lab_progress')).length, 2)
    await pg.exec(
      `update certificates set revoked=true; update profiles set suspended=true where id='${me}'`,
    )
    assert.equal((await verify()).revoked, true)
    await auth(me)
    await assert.rejects(upsert(me, state))
    assert.equal((await rows('select * from lab_progress')).length, 0)
  } finally {
    await pg.close()
  }
})
