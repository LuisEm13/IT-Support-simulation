import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { projectRef, projectUrl } from '../src/project.js'

// Fingerprint of the public browser key verified against Itlabproject Auth.
// Re-verify the replacement at that project before updating this on rotation.
const publicKeyHash = '5a7d36f71f212755d19e47ba36ef75e772b01d729891939cad19ca9ec5f3c58d'

export function projectKey(mode, env) {
  if (mode === 'offline') return ''
  if (env.VITE_SUPABASE_URL !== projectUrl)
    throw new Error('LabDesk requires VITE_SUPABASE_URL=' + projectUrl)
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (
    !key?.startsWith('sb_publishable_') ||
    createHash('sha256').update(key).digest('hex') !== publicKeyHash
  )
    throw new Error('LabDesk requires the verified Itlabproject VITE_SUPABASE_PUBLISHABLE_KEY')
  return key
}

export function checkLink(file = 'supabase/.temp/project-ref') {
  if (!existsSync(file)) return false
  if (readFileSync(file, 'utf8').trim() !== projectRef)
    throw new Error('Stop. The Supabase CLI is linked to a different project.')
  return true
}
