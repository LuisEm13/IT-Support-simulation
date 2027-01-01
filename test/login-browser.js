import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { projectUrl } from '../src/project.js'
import { labs } from '../src/engine/catalog.js'

// Exercise the real Auth client with local responses. No requests may leave the browser.
const server = await preview({
  base: '/IT-Support-simulation/',
  build: { outDir: 'dist-pages' },
  preview: { host: '127.0.0.1', port: 4277 },
})
let browser
try {
  browser = await chromium.launch({
    headless: true,
    ...(process.platform === 'win32' ? { channel: 'msedge' } : {}),
  })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  page.setDefaultTimeout(9000)
  const home = server.resolvedUrls.local[0]
  const user = {
    id: randomUUID(),
    email: 'learner@example.invalid',
    aud: 'authenticated',
    user_metadata: {},
  }
  const password = randomUUID()
  const session = {
    user,
    access_token: randomUUID(),
    refresh_token: randomUUID(),
    token_type: 'bearer',
    expires_in: 3600,
  }
  const calls = [],
    failures = []
  const button = (name) => page.getByRole('button', { name, exact: true }).first().click()
  const field = (name) => page.getByLabel(name, { exact: true })
  const heading = (name) => page.getByRole('heading', { name, exact: true }).first().waitFor()
  const responses = {
    profiles: { display_name: 'Morgan', created_at: new Date().toISOString() },
    lab_progress: [],
    user_preferences: [{ default_mode: 'Guided' }],
    lab_settings: [],
    lessons: Object.keys(labs).map((lab_id) => ({ lab_id })),
    tickets: [
      {
        session_id: 'queue-windows',
        scenario: 'windows',
        status: 'Open',
        created_at: new Date().toISOString(),
      },
    ],
    certificates: [],
    user_achievements: [],
    lab_results: [],
    lab_verify: null,
  }
  page.on('pageerror', (err) => failures.push(err.message))
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === new URL(home).origin) return route.continue()
    if (url.origin !== projectUrl) {
      failures.push('Unexpected origin')
      return route.abort()
    }
    const endpoint = url.pathname.split('/').at(-1)
    const respond = (json, status = 200) =>
      route.fulfill({
        status,
        json,
        headers: {
          'x-supabase-api-version': '2024-01-01',
          'access-control-expose-headers': 'x-supabase-api-version',
        },
      })
    if (endpoint === 'lab_save') {
      const input = req.postDataJSON()
      if (input.expected_revision !== (responses.lab_progress[0]?.revision ?? null))
        failures.push('Stale checkpoint')
      const revision = randomUUID()
      responses.lab_progress = [{ revision, state: input.snapshot }]
      return respond(revision)
    }
    if (endpoint === 'lab-customer') {
      calls.push('edge')
      const input = req.postDataJSON()
      const saved = responses.lab_progress[0]?.state.sessions['desk-Guided-windows']
      const turn = saved?.w.support.aiTurn
      if (
        !turn ||
        turn.id !== input.id ||
        input.sid !== saved.key + '-' + saved.started ||
        Object.keys(input).length !== 2
      )
        failures.push('Unbound conversation')
      return respond({
        id: input.id,
        reply: turn?.facts?.internet ? 'Sure. ' + turn.facts.internet : null,
      })
    }
    if (url.pathname.startsWith('/rest/v1/') && Object.hasOwn(responses, endpoint))
      return respond(responses[endpoint])
    calls.push(req.method() + ' ' + endpoint)
    if (endpoint === 'signup' || endpoint === 'recover') {
      if (url.searchParams.get('redirect_to') !== home) failures.push('Wrong email redirect')
      if (req.postDataJSON().email !== user.email) failures.push('Incorrect email')
      if (endpoint === 'signup' && req.postDataJSON().data.full_name !== 'Morgan')
        failures.push('Incorrect name')
      return respond(endpoint === 'signup' ? user : {})
    }
    if (endpoint === 'token') {
      const body = req.postDataJSON()
      if (body.email !== user.email || body.password !== password)
        return respond({ code: 'invalid_credentials', message: 'Invalid login credentials' }, 400)
      return respond(session)
    }
    if (endpoint === 'logout') return route.fulfill({ status: 204 })
    if (endpoint === 'user') return respond(user)
    failures.push('Unexpected route ' + url.pathname)
    await route.abort()
  })

  await page.goto(home)
  await heading('Welcome back')
  await field('Email address').fill(user.email)
  await field('Password').fill(randomUUID())
  await button('Sign in')
  assert.match(await page.getByRole('alert').innerText(), /incorrect/i)
  await button('Create account')
  await field('Student name').fill('Morgan')
  await field('Password').fill(password)
  await button('Create account')
  await heading('Check your inbox')
  await button('Back to sign in')
  await button('Forgot password?')
  await button('Send reset link')
  await heading('Check your inbox')
  await button('Back to sign in')
  await field('Password').fill(password)
  await button('Sign in')
  await heading('Welcome, Morgan!')
  await page.reload()
  await heading('Welcome, Morgan!')
  const logout = async () => {
    await page.locator('button.profile').click()
    await button('Sign out')
    await heading('Welcome back')
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.locator('.sidebar button[title="Help Desk"]').click()
  await button('#HD-1042')
  await button('Start lab')
  await button('Claim ticket')
  await page.getByText('1 of 7 steps').waitFor()
  assert.equal(await field('Incident priority').inputValue(), 'Medium')
  await field('Incident urgency').selectOption('Immediate')
  await page.getByText('0 of 7 steps').waitFor()
  await field('Incident priority').selectOption('Medium')
  await field('Reply to requester').fill('What is the error?')
  await button('Send reply')
  await page.getByText('The update service did not start after reboot.').waitFor()
  await field('Reply to requester').fill('Did you check your internet?')
  await button('Send reply')
  await page.getByText(/Marco is typing/).waitFor()
  await page.getByText(/Sure. Yes, I can browse websites/).waitFor()
  assert.equal(calls.filter((k) => k === 'edge').length, 2)
  await page.getByText('2 of 7 steps').waitFor()
  await page.reload()
  await field('Reply to requester').waitFor()
  await page.getByText('2 of 7 steps').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.setViewportSize({ width: 1440, height: 960 })
  await button('Exit lab')
  await logout()
  await field('Email address').fill(user.email)
  await field('Password').fill(password)
  await button('Sign in')
  await page.getByText('2 of 7 steps').waitFor()
  assert.equal(await page.locator('.thread .reply').count(), 2)
  await button('Exit lab')
  await logout()
  responses.lab_progress = []
  console.log(
    'Incident triage, fallback, AI delivery, mobile width, refresh and sign-in restore passed with local responses.',
  )
  console.log(
    'Login error, signup, reset request, login, reload and sign-out passed with local responses.',
  )

  const callback = new URLSearchParams({
    type: 'recovery',
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: '3600',
    token_type: 'bearer',
  })
  await page.goto(home + '#' + callback)
  await page.reload()
  await heading('Choose a new password')
  const updated = randomUUID()
  await field('New password').fill(updated)
  await field('Confirm new password').fill(randomUUID())
  await button('Update password')
  await page.getByText('The passwords do not match.').waitFor()
  await field('Confirm new password').fill(updated)
  await button('Update password')
  await heading('Password updated')
  await button('Open workspace')
  await heading('Welcome, Morgan!')
  await logout()
  for (const action of ['POST signup', 'POST token', 'POST recover', 'PUT user', 'POST logout'])
    assert.ok(calls.includes(action), action)
  assert.deepEqual(failures, [])
  console.log('Recovery callback, password confirmation and account menu passed with local responses.')
} finally {
  await browser?.close()
  server.httpServer.close()
}
