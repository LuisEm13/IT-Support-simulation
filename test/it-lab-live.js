import { randomUUID, randomBytes } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { loadEnv, preview } from 'vite'
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { read, decoded, origin } from '../.codex/labdesk-mcp/server.js'
import { catalog } from '../scripts/catalog.js'
import { projectKey } from '../scripts/project-config.js'
import { projectFetch, projectUrl } from '../src/project.js'
import { payload, sessionId, track } from '../src/checkpoint.js'
import { startWorld } from '../src/engine/office.js'
import { taskFor } from '../src/physical/procedure.js'
import { anchor, travel } from '../src/engine/direct.js'
import { contacts } from '../src/engine/mounts.js'
import { grade } from '../src/engine/grading.js'
import { act } from '../src/engine/world.js'
import { labs } from '../src/engine/catalog.js'

const expected =
  'profiles user_roles user_preferences learning_paths learning_modules lessons learning_progress lesson_completions laboratories laboratory_sessions laboratory_progress laboratory_configurations simulation_events hardware_components hardware_categories virtual_computers computer_components assembly_sessions assembly_actions network_devices network_interfaces network_topologies network_connections ip_configurations vlans network_simulation_sessions virtual_servers domains active_directory_users active_directory_groups organizational_units group_policies domain_join_records server_services tickets ticket_comments ticket_assignments ticket_work_logs ticket_attachments ticket_categories assessments assessment_questions assessment_attempts assessment_answers assessment_results achievements user_achievements certificates activity_logs user_sessions laboratory_events lab_results lab_completions lab_progress lab_settings'.split(
    ' ',
  )
function requireOk(value, label) {
  if (!value) {
    console.error('Failure at', label)
    throw Error('Database verification failed')
  }
}
function checked(response, label) {
  if (response.error) {
    const code = response.error.code || response.error.status
    console.error(label, 'error', /^[\w]{1,32}$/.test(code) ? code : 'request failed')
    throw Error('Database verification failed')
  }
  return response.data
}
async function run(client, query) {
  await read(client, 'get_project_url')
  const reply = await client.callTool({ name: 'execute_sql', arguments: { query } })
  if (reply.isError) {
    console.error(
      'Fixture or verification query failed',
      String(reply.content?.[0]?.text || '').match(
        /permission denied|does not exist|invalid input|duplicate key|missing column|syntax error|violates [a-z ]+constraint|not allowed|not null|authentication|access denied|requires approval|timeout/gi,
      ) || 'check access',
    )
    throw Error('Database verification failed')
  }
  const data = decoded(reply),
    body = data.result ?? data
  return Array.isArray(body)
    ? body
    : JSON.parse(String(body).match(/\[\s*\{[\s\S]*\}\s*\]/)?.[0] || '[]')
}
async function inspect(client) {
  const { counts, applied } = await catalog(client)
  requireOk(
    applied.length >= 5 &&
      counts.rls === expected.length &&
      counts.buckets === 2 &&
      counts.foreign_keys >= 65,
    'inventory totals',
  )
  const [checks] = await run(
    client,
    `
 select (select count(*)::int from pg_class c where c.relnamespace='public'::regnamespace and c.relname=any(array[${expected.map((v) => "'" + v + "'").join(',')}]) and c.relrowsecurity and exists (select from pg_policy p where p.polrelid=c.oid)) as secured,
 (select count(*)::int from pg_constraint where connamespace='public'::regnamespace and contype='f' and convalidated) as valid_fks,
 (select count(*)::int from storage.buckets where id in ('lab-attachments','profile-avatars') and not public) as private_buckets,
 (select count(*)::int from public.lessons) as lessons,(select count(*)::int from public.assessment_questions) as questions,
 not has_table_privilege('authenticated','public.certificates','insert') as protected_certificates,
 not has_table_privilege('authenticated','public.user_roles','update') as protected_roles,
 not has_function_privilege('anon','public.lab_save(jsonb,uuid,uuid,jsonb)','execute') as protected_save`,
  )
  console.log('Live it_lab checks', checks)
  requireOk(
    checks.secured === expected.length &&
      checks.valid_fks === counts.foreign_keys &&
      checks.private_buckets === 2 &&
      checks.lessons === 11 &&
      checks.protected_roles &&
      checks.protected_certificates &&
      checks.protected_save,
    'schema and privileges',
  )
}
async function browserCheck(email, password) {
  const server = await preview({ preview: { host: '127.0.0.1', port: 4282, strictPort: true } })
  let browser
  const errors = []
  let step = 'start'
  try {
    browser = await chromium.launch({
      headless: true,
      ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
    })
    const page = await browser.newPage({ viewport: { width: 1450, height: 950 } })
    page.on('pageerror', () => errors.push('JS exception'))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push('console error')
    })
    page.on('response', (r) => {
      if (r.url().startsWith(origin) && r.status() >= 400)
        console.log(
          'Browser HTTP error',
          new URL(r.url()).pathname.split('/').slice(0, 4).join('/'),
          r.status(),
        )
    })
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      return url.hostname === '127.0.0.1' || url.origin === origin ? route.continue() : route.abort()
    })
    page.setDefaultTimeout(18000)
    const click = (name) => page.getByRole('button', { name, exact: true }).first().click()
    step = 'guest'
    await page.goto(server.resolvedUrls.local[0])
    await click('Exit lab')
    await page.locator('button.profile').click()
    await click('Sign in or create account')
    step = 'sign-in'
    await page.locator('input[type=email]').fill(email)
    await page.locator('input[type=password]').fill(password)
    await click('Sign in')
    step = 'saved desktop'
    await page.getByRole('button', { name: 'Exit lab', exact: true }).waitFor()
    await click('Exit lab')
    await page.locator('button.profile').click()
    await click('Profile & settings')
    step = 'profile edit'
    const field = page.getByLabel('Student name').first()
    await field.fill('MCP test learner')
    await click('Save profile')
    await page.getByText('Synced with Supabase', { exact: true }).first().waitFor()
    step = 'restore after refresh'
    await page.evaluate(() => {
      for (const name of Object.keys(localStorage))
        if (name.startsWith('labdesk.')) localStorage.removeItem(name)
    })
    await page.reload()
    await page.getByRole('button', { name: 'Exit lab', exact: true }).waitFor()
    await click('Exit lab')
    await page.locator('button.profile').filter({ hasText: 'MCP test learner' }).waitFor()
    requireOk(!errors.length, 'browser errors')
    console.log(
      'Browser sign-in, session restore without local checkpoint, edit and resync passed. Console errors',
      errors.length,
    )
  } catch (e) {
    console.log('Browser check failed', step, 'error count', errors.length)
    throw Error('Database verification failed')
  } finally {
    await browser?.close()
    server.httpServer.close()
  }
}
export async function verify(client) {
  if (origin !== projectUrl || origin !== 'https://txbtnravlqseugsulzdk.supabase.co')
    throw Error('Project mismatch')
  await inspect(client)
  const key = projectKey('production', loadEnv('production', process.cwd(), 'VITE_'))
  const make = () =>
    createClient(origin, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: projectFetch },
    })
  const a = make(),
    b = make()
  const [uid, other, tag, browser] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()]
  const password = randomBytes(32).toString('hex')
  const pg = new PGlite({ extensions: { pgcrypto } })
  let hash
  try {
    await pg.exec('create extension pgcrypto')
    hash = (await pg.query("select crypt($1,gen_salt('bf',10)) as hash", [password])).rows[0].hash
  } finally {
    await pg.close()
  }
  requireOk(/^\$2[aby]\$\d{2}\$[0-9A-Za-z.\/]{53}$/.test(hash), 'one-time local password verifier')
  const email = (id) => 'labdesk-' + id + '@example.invalid'
  const cleanup = []
  const where =
    "id in ('" + uid + "','" + other + "') and raw_user_meta_data->>'labdesk_fixture'='" + tag + "'"
  console.log('Test run ID', tag)
  try {
    const users = [uid, other]
      .map(
        (id) =>
          "('00000000-0000-0000-0000-000000000000','" +
          id +
          "','authenticated','authenticated','" +
          email(id) +
          "','" +
          hash +
          '\',now(),\'{"provider":"email","providers":["email"]}\',\'{"labdesk_fixture":"' +
          tag +
          "\",\"full_name\":\"LabDesk QA\"}',now(),now(),'','','','')",
      )
      .join(',')
    await run(
      client,
      'insert into auth.users(instance_id,id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change,email_change_token_new) values ' +
        users +
        ' returning true as created',
    )
    for (const [db, id] of [
      [a, uid],
      [b, other],
    ]) {
      const auth = checked(
        await db.auth.signInWithPassword({ email: email(id), password }),
        'Auth sign-in',
      )
      requireOk(auth.user.id === id, 'authenticated identity')
      const profile = checked(
        await db.from('profiles').select('display_name,is_admin').eq('id', id).single(),
        'profile read',
      )
      requireOk(profile.display_name === 'LabDesk QA' && !profile.is_admin, 'profile trigger')
    }
    console.log('Two Auth sessions and profile provisioning passed')
    const state = {
      name: 'LabDesk QA',
      created: Date.now(),
      latest: 'network-Guided-',
      sessions: {},
      results: [],
      certs: [],
      activity: [{ date: Date.now(), text: 'LabDesk test' }],
      preference: 'Practice',
    }
    for (const id of Object.keys(labs)) {
      const k = id + '-Guided-' + (id === 'desk' ? 'dns' : '')
      state.sessions[k] = {
        key: k,
        mode: 'Guided',
        started: Date.now(),
        w: startWorld(state, id, 'Guided'),
      }
    }
    const rig = state.sessions['hardware-Guided-']
    const action = taskFor(rig.w)
    const point = contacts(rig.w, action.key).find((t) => t.name === action.target)
    const move = {
      op: 'gesture',
      key: action.key,
      target: action.target,
      at: point.at,
      start: anchor(rig.w, action.key),
      motion: point.motion,
      stroke: travel[point.motion] + 2,
      path: 150,
      angle: 0,
    }
    act(rig.w, 'shop', move)
    requireOk(!rig.w.errors.length, 'physical action')
    track(rig, 'shop', move, rig.w, false)
    const desk = state.sessions['desk-Guided-dns']
    for (const [type, p] of [
      ['claim', {}],
      ['chat', { value: 'What happened?' }],
      ['ticketNote', { value: 'Investigating the simulated DNS incident.' }],
    ]) {
      act(desk.w, type, p)
      track(desk, type, p, desk.w, false)
    }
    const exam = (state.sessions['network-Assessment-'] = {
      key: 'network-Assessment-',
      mode: 'Assessment',
      started: Date.now() - 5000,
      w: startWorld(state, 'network', 'Assessment'),
    })
    const rev = checked(await a.rpc('lab_save', payload(state, null, browser)), 'initial lab save')
    for (const line of [
      'ipconfig /all',
      'ping 192.168.50.1',
      'nslookup portal.example.com',
      'ipconfig /renew',
      'nslookup portal.example.com',
      'ping portal.example.com',
    ])
      act(exam.w, 'command', { line })
    exam.result = {
      ...grade(exam.w),
      key: randomUUID(),
      mode: 'Assessment',
      date: Date.now(),
      id: 'network',
    }
    state.results.push(exam.result)
    checked(await a.rpc('lab_save', payload(state, rev, browser)), 'assessment save')
    for (const table of expected.filter((t) => t !== 'ticket_attachments')) {
      const result = checked(await a.from(table).select('*').limit(1), 'read ' + table)
      requireOk(result.length, table + ' missing projection')
    }
    requireOk(
      checked(await a.from('tickets').select('status'), 'assigned queue').length === 10,
      'ticket assigned once',
    )
    const persisted = checked(
      await a.from('lab_progress').select('state').single(),
      'load saved configurations',
    ).state
    for (const [id, v] of Object.entries(state.sessions)) {
      const saved = persisted.sessions[id]
      requireOk(
        saved.w.lab === v.w.lab && saved.started === v.started && saved.mode === v.mode,
        'restore ' + v.w.lab,
      )
    }
    requireOk(
      persisted.sessions[rig.key].w.rig.screws.panel === rig.w.rig.screws.panel,
      'restore physical screw',
    )
    requireOk(persisted.sessions[desk.key].w.support.chat.length === 1, 'restore ticket conversation')
    requireOk(
      checked(await a.rpc('lab_admin_summary'), 'learner summary protection').length === 0,
      'admin protection',
    )
    const cert = checked(await a.from('certificates').select('id').single(), 'certificate record')
    requireOk(
      checked(await make().rpc('lab_verify', { code: cert.id }), 'public certificate lookup').name ===
        state.name,
      'verified certificate',
    )
    const otherRows = checked(await b.from('lab_progress').select('user_id'), 'second user RLS')
    requireOk(!otherRows.length, 'checkpoint visibility')
    requireOk(
      (await b.from('user_roles').update({ role: 'admin' }).eq('user_id', other)).error,
      'admin escalation denied',
    )
    requireOk(
      (await a.rpc('lab_save', payload(state, rev, browser))).error?.code === '40001',
      'stale update rejected',
    )
    console.log(
      'Live checkpoint, module projections, certificates, role restrictions and cross-user isolation passed',
    )
    for (const [bucket, suffix, mime] of [
      ['lab-attachments', sessionId(desk) + '/' + randomUUID() + '.txt', 'text/plain'],
      ['profile-avatars', randomUUID() + '.png', 'image/png'],
    ]) {
      const path = uid + '/' + suffix
      const store = a.storage.from(bucket)
      const bytes =
        mime === 'image/png'
          ? Buffer.from(
              'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVQYV2NgYAAAAAMAASsJTYQAAAAASUVORK5CYII=',
              'base64',
            )
          : Buffer.from('test')
      checked(await store.upload(path, bytes, { contentType: mime }), 'upload ' + bucket)
      cleanup.push([store, path])
      checked(await store.download(path), 'own file download')
      requireOk((await b.storage.from(bucket).download(path)).error, 'cross-user download denied')
      if (bucket === 'lab-attachments')
        checked(
          await a
            .from('ticket_attachments')
            .insert({ user_id: uid, path, filename: 'check.txt', session_id: sessionId(desk) }),
          'attachment metadata',
        )
    }
    console.log('Both private buckets passed authenticated upload, download and isolation checks')
    const scoped = await run(
      client,
      "update public.profiles set is_admin=true where id='" +
        other +
        "' and exists (select from auth.users where id='" +
        other +
        "' and raw_user_meta_data->>'labdesk_fixture'='" +
        tag +
        "') returning is_admin",
    )
    requireOk(scoped[0]?.is_admin, 'temporary administrator fixture')
    requireOk(
      checked(await b.rpc('lab_admin_summary'), 'admin report').some(
        (t) => t.lab === 'network' && t.passes > 0,
      ),
      'admin totals',
    )
    requireOk(
      !checked(
        await b.from('lab_progress').select('user_id').eq('user_id', uid),
        'admin private restriction',
      ).length,
      'private checkpoint restriction',
    )
    const revoked = checked(
      await b
        .from('certificates')
        .update({ revoked: true })
        .eq('id', cert.id)
        .select('revoked')
        .single(),
      'admin revocation',
    )
    requireOk(
      revoked.revoked &&
        checked(await make().rpc('lab_verify', { code: cert.id }), 'revocation lookup').revoked,
      'verification reflects revocation',
    )
    console.log(
      'All lab sessions, physical action, inbox, restricted admin report and revocation passed',
    )
    await browserCheck(email(uid), password)
  } finally {
    for (const [store, path] of cleanup) {
      const response = await store.remove([path]).catch(() => ({ error: true }))
      if (response.error) console.error('Test object cleanup needs review')
    }
    const deleted = await run(
      client,
      'with removed as (delete from auth.users where ' +
        where +
        ' returning id) select count(*)::int as removed from removed',
    )
    const remaining = await run(
      client,
      'select (select count(*) from auth.users where ' +
        where +
        ")::int as users,(select count(*) from storage.objects where split_part(name,'/',1) in ('" +
        uid +
        "','" +
        other +
        "'))::int as files,(select count(*) from public.profiles where id in ('" +
        uid +
        "','" +
        other +
        "'))::int as profiles",
    )
    console.log('Test records removed', deleted[0]?.removed, 'Remaining', remaining[0])
    requireOk(remaining[0] && Object.values(remaining[0]).every((n) => n === 0), 'fixture cleanup')
  }
}
