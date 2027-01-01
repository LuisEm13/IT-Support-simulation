export const projectRef = 'txbtnravlqseugsulzdk'
export const projectUrl = 'https://' + projectRef + '.supabase.co'

// Only the Supabase client uses this transport. Never forward a key or session
// to a different origin, even in response to an HTTP redirect.
export function projectFetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : input)
  if (url.origin !== projectUrl) throw new Error('Unexpected LabDesk Supabase destination')
  return fetch(input, { ...init, redirect: 'error' })
}
