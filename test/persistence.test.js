import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { payload, track, sessionId } from '../src/checkpoint.js'
import { startWorld } from '../src/engine/office.js'
import { labs } from '../src/engine/catalog.js'
import { act } from '../src/engine/world.js'
import { grade } from '../src/engine/grading.js'
const uuid = () => crypto.randomUUID()
test('full schema, checkpoint, owner and attachment boundaries, grading, stale writes and grants', async () => {
  const pg = new PGlite()
  const [me, other, browser] = [uuid(), uuid(), uuid()]
  const rows = async (sql, params = []) => (await pg.query(sql, params)).rows
  const sign = async (id) =>
    pg.exec("reset role;set role authenticated;set request.jwt.claim.sub='" + id + "';")
  try {
    await pg.exec(
      "create schema auth;create schema storage;create role authenticated;create role anon;create table auth.users(id uuid primary key,raw_user_meta_data jsonb);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;grant usage on schema auth,storage to authenticated;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant all on storage.objects to authenticated;",
    )
    for (const f of readdirSync('supabase/migrations').sort())
      await pg.exec(readFileSync('supabase/migrations/' + f, 'utf8'))
    await rows('insert into auth.users values ($1,\'{"full_name":"Student"}\'),($2,\'{}\')', [me, other])
    const tables = await rows(
      "select relname,relrowsecurity as rls from pg_class where relnamespace='public'::regnamespace and relkind='r'",
    )
    assert(tables.length >= 54)
    assert(tables.every((t) => t.rls))
    await sign(me)
    assert.equal((await rows('select display_name from profiles'))[0].display_name, 'Student')
    assert.equal((await rows('select role from user_roles'))[0].role, 'learner')
    await assert.rejects(rows("update user_roles set role='admin'"))
    assert.equal((await rows('update profiles set is_admin=true returning id')).length, 0)
    const state = {
      latest: 'network',
      sessions: {},
      results: [],
      name: 'Learner',
      activity: [{ date: Date.now(), text: 'Started a lab' }],
      preference: 'Practice',
      certs: [],
    }
    for (const lab of Object.keys(labs)) {
      const mode = lab === 'network' ? 'Assessment' : 'Guided'
      state.sessions[lab] = {
        key: lab,
        mode,
        started: Date.now() - 1000,
        w: startWorld(state, lab, mode),
      }
    }
    const desk = state.sessions.desk
    desk.key = 'desk-Guided-dns'
    state.sessions[desk.key] = desk
    delete state.sessions.desk
    assert.equal((await rows('select * from tickets')).length, 10)
    desk.w.users[0].passcode = 'not-to-be-saved'
    desk.w.nodes.PC01.history = [{ line: 'not-to-be-saved' }]
    act(desk.w, 'claim')
    track(desk, 'claim', {}, desk.w, false)
    act(desk.w, 'chat', { value: 'What did you see?' })
    const save = async (revision) => {
      const params = payload(state, revision, browser)
      assert(!JSON.stringify(params).includes('not-to-be-saved'))
      return (
        await rows('select lab_save($1::jsonb,$2,$3,$4::jsonb) as rev', [
          JSON.stringify(params.snapshot),
          revision,
          browser,
          JSON.stringify(params.models),
        ])
      )[0].rev
    }
    const first = await save(null)
    await assert.rejects(save(null), /conflict/)
    assert.equal((await rows('select * from laboratory_sessions')).length, 12)
    assert.equal((await rows('select * from tickets')).length, 10)
    assert.equal((await rows('select * from ticket_comments')).length, 1)
    for (const table of [
      'network_devices',
      'network_interfaces',
      'ip_configurations',
      'assembly_sessions',
      'computer_components',
      'virtual_servers',
      'domains',
      'active_directory_users',
      'ticket_assignments',
      'user_sessions',
      'activity_logs',
      'laboratory_configurations',
      'simulation_events',
      'learning_progress',
    ])
      assert((await rows('select * from ' + table + ' limit 1')).length, table)
    const s = state.sessions.network
    for (const line of [
      'ipconfig /all',
      'ping 192.168.50.1',
      'nslookup portal.example.com',
      'ipconfig /renew',
      'nslookup portal.example.com',
      'ping portal.example.com',
    ])
      act(s.w, 'command', { line })
    s.result = { ...grade(s.w), key: uuid(), id: 'network', date: Date.now(), mode: 'Assessment' }
    assert(s.result.passed)
    state.results.push(s.result)
    const revision = await save(first)
    assert.equal((await rows('select count(*)::int n from assessment_answers'))[0].n, 5)
    assert.equal((await rows('select * from certificates')).length, 1)
    assert.equal((await rows('select * from lesson_completions')).length, 1)
    assert.equal((await rows('select * from user_achievements')).length, 3)
    assert.equal((await rows('select * from assessment_results'))[0].passed, true)
    await save(revision)
    const file = me + '/' + sessionId(desk) + '/' + uuid() + '.txt'
    await rows("insert into storage.objects(bucket_id,name) values('lab-attachments',$1)", [file])
    await rows(
      "insert into ticket_attachments(user_id,session_id,path,filename)values($1,$2,$3,'test.txt')",
      [me, sessionId(desk), file],
    )
    await sign(other)
    for (const t of [
      'storage.objects',
      'ticket_attachments',
      'lab_progress',
      'certificates',
      'assessment_results',
      'network_devices',
      'laboratory_configurations',
      'user_achievements',
    ]) {
      assert.equal((await rows('select * from ' + t)).length, 0, t)
    }
    await assert.rejects(
      rows("insert into storage.objects(bucket_id,name) values('lab-attachments',$1)", [file]),
    )
    await assert.rejects(rows('insert into certificates default values'))
    s.result.checks[0].done = false
    await save(null)
    assert.equal((await rows('select * from certificates')).length, 0)
    assert.equal((await rows('select passed from assessment_results'))[0].passed, false)
    assert.equal((await rows('select * from lesson_completions')).length, 0)
    assert.equal((await rows('select * from lab_admin_summary()')).length, 0)
    await pg.exec("reset role;update profiles set is_admin=true where id='" + other + "'")
    await sign(other)
    assert.equal((await rows('select * from lab_admin_summary()'))[0].lab, 'network')
    assert.equal((await rows('select * from lab_progress')).length, 1)
    await pg.exec('reset role;set role anon')
    assert.equal((await rows('select * from lessons')).length, 11)
    await assert.rejects(rows('select * from laboratory_sessions'))
  } finally {
    await pg.close()
  }
})
