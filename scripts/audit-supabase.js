import { loadEnv } from 'vite'
import { projectUrl } from '../src/project.js'
import { checkLink, projectKey } from './project-config.js'

// Read public metadata only. No SQL, account creation, or user records.
const tables = [
  'lab_profiles',
  'lab_settings',
  'lab_progress',
  'lab_results',
  'lab_completions',
  'lab_tickets',
  'lab_achievements',
  'lab_certificates',
]
async function audit() {
  console.log('Expected project', projectUrl)
  let key
  for (const mode of ['development', 'production']) {
    key = projectKey(mode, loadEnv(mode, process.cwd(), 'VITE_'))
    console.log(mode, 'URL and verified publishable key match')
  }
  console.log('Supabase CLI', checkLink() ? 'target matches' : 'unlinked, no migration target confirmed')
  const get = async (path) => {
    const response = await fetch(projectUrl + path, {
      method: 'GET',
      headers: { apikey: key },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    })
    return {
      status: response.status,
      body: await response.json().catch(() => null),
    }
  }
  const issuer = projectUrl + '/auth/v1'
  const oidc = await get('/auth/v1/.well-known/openid-configuration')
  if (oidc.status !== 200 || oidc.body?.issuer !== issuer)
    throw new Error('Auth issuer could not be verified. Stopping before REST checks.')
  const settings = await get('/auth/v1/settings')
  if (settings.status !== 200 || !settings.body?.external)
    throw new Error('Auth settings check failed. Check the project and public key.')
  console.log('Verified Auth issuer', issuer)
  console.log('Email provider', settings.body.external.email ? 'enabled' : 'disabled')
  let missing = 0
  let unknown = 0
  for (const table of tables) {
    const { status, body } = await get('/rest/v1/' + table + '?limit=0')
    if (status === 404 && body?.code === 'PGRST205') {
      console.log(table, '404 PGRST205, absent from the API schema cache')
      missing++
    } else if ((status === 401 || status === 403) && body?.code === '42501') {
      console.log(table, status, 'anonymous access denied')
    } else if (status === 200 || status === 206) {
      console.log(table, status, 'zero-row request accepted, review grants and RLS')
    } else {
      console.log(table, status, 'inconclusive')
      unknown++
    }
  }
  console.log('Not exposed through REST:', missing, 'Inconclusive:', unknown)
  console.log('This test cannot verify signed-in permissions, migration history or cloud writes.')
  if (missing || unknown) process.exitCode = 2
}

audit().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
