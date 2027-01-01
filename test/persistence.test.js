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
    await pg.exec('create role service_role')
    for (const f of readdirSync('supabase/migrations')
      .filter((f) => f.endsWith('.sql'))
      .sort())
      await pg.exec(readFileSync('supabase/migrations/' + f, 'utf8'))
    await rows('insert into auth.users values ($1,\'{"full_name":"Student"}\'),($2,\'{}\')', [me, other])
    const tables = await rows(
      "select relname,relrowsecurity as rls from pg_class where relnamespace='public'::regnamespace and relkind='r'",
    )
    assert(tables.length >= 56)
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
    const turn = uuid()
    act(desk.w, 'chat', { value: 'What did you see?', id: turn, ai: true })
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
    const sid = sessionId(desk)
    const saved = (
      await rows('select details,priority,status from tickets where session_id=$1', [sid])
    )[0]
    assert.equal(saved.priority, 'High')
    assert.equal(saved.status, 'In progress')
    assert.equal(saved.details.customer.name, 'Jordan Reyes')
    assert.equal(saved.details.chat[0][2].id, turn)
    assert.equal(
      (await rows('select percent from laboratory_progress where session_id=$1', [sid]))[0].percent,
      29,
    )
    const reserve = (id, turnId, minute = 6) =>
      rows('select public.lab_ai_reserve($1,$2,$3,$4,$5,60) as reply', [
        id,
        sid,
        turnId,
        'test-model',
        minute,
      ])
    await assert.rejects(reserve(me, turn), /permission/)
    await pg.exec('reset role; set role service_role')
    assert.equal((await reserve(other, turn))[0].reply, null)
    assert.equal((await reserve(me, uuid()))[0].reply, null)
    assert.equal((await reserve(me, turn, 0))[0].reply.limited, true)
    assert.equal((await reserve(me, turn))[0].reply.question, 'What did you see?')
    assert.equal((await reserve(me, turn))[0].reply, null)
    assert.equal((await reserve(me, turn, 1))[0].reply.limited, true)
    await rows("select public.lab_ai_finish($1,$2,'ok',1,100,18)", [me, turn])
    await sign(me)
    assert.deepEqual(await rows('select outcome,input_tokens,output_tokens from lab_ai_usage'), [
      { outcome: 'ok', input_tokens: 100, output_tokens: 18 },
    ])
    await assert.rejects(rows('update lab_ai_usage set attempts=0'))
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
    const savedRevision = await save(revision)
    const file = me + '/' + sessionId(desk) + '/' + uuid() + '.txt'
    await rows("insert into storage.objects(bucket_id,name) values('lab-attachments',$1)", [file])
    await rows(
      "insert into ticket_attachments(user_id,session_id,path,filename)values($1,$2,$3,'test.txt')",
      [me, sessionId(desk), file],
    )
    await sign(other)
    for (const t of [
      'lab_ai_usage',
      'ticket_comments',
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
    await sign(me)
    const restored = (await rows('select state from lab_progress'))[0].state
    Object.assign(state, restored)
    const resumed = state.sessions[desk.key]
    const w = resumed.w
    assert.equal(w.support.chat.length, 1)
    assert.equal(w.support.claimed, true)
    act(w, 'chat', { value: 'What have you tried?', id: uuid(), ai: true })
    const nextRevision = await save(savedRevision)
    const context = (
      await rows("select details->'aiTurn' as context from tickets where session_id=$1", [sid])
    )[0].context
    assert.equal(context.recentTurns[0].question, 'What did you see?')
    assert.equal(typeof context.facts.history, 'string')
    act(w, 'browse', { url: 'portal.example.com' })
    for (const line of ['ipconfig /all', 'ping 192.168.50.1', 'ipconfig /renew'])
      act(w, 'command', { line })
    act(w, 'browse', { url: 'portal.example.com' })
    act(w, 'chat', { value: 'Can you try again?', id: uuid() })
    act(w, 'resolutionNote', { value: 'Corrected DNS via DHCP and verified the website opened.' })
    act(w, 'cause', { value: 'Wrong DNS server' })
    act(w, 'close')
    assert.ok(w.support.closed && w.support.notes.includes('verified'))
    resumed.result = {
      ...grade(w, 0),
      key: uuid(),
      id: 'desk',
      mode: 'Guided',
      date: Date.now(),
      incident: w.support,
    }
    state.results.unshift(resumed.result)
    await save(nextRevision)
    assert.equal(
      (await rows('select status from tickets where session_id=$1', [sid]))[0].status,
      'Closed',
    )
    assert.equal(
      (await rows('select percent from laboratory_progress where session_id=$1', [sid]))[0].percent,
      100,
    )
    const result = (await rows("select passed,feedback from lab_results where lab='desk'"))[0]
    assert.ok(result.passed)
    assert.equal(result.feedback.performance.documentation, 100)
    assert.equal(result.feedback.incident.chat.length, 3)
    await pg.exec('reset role;set role anon')
    assert.equal((await rows('select * from lessons')).length, 11)
    await assert.rejects(rows('select * from laboratory_sessions'))
  } finally {
    await pg.close()
  }
})
