import { generate, openAI } from './provider.js'
const project = 'https://txbtnravlqseugsulzdk.supabase.co'
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i
const limit = (value, fallback) => (/^\d{1,4}$/.test(value) ? Number(value) : fallback)
export function handler(env, request = fetch, providerFactory = openAI) {
  return async (req) => {
    const origin = req.headers.get('origin') || ''
    const allowed = ['https://luisem13.github.io', 'http://127.0.0.1:5174', 'http://127.0.0.1:5173']
    const headers = {
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    }
    if (origin && !allowed.includes(origin)) return new Response(null, { status: 403 })
    if (origin) headers['Access-Control-Allow-Origin'] = origin
    const result = (data, status = 200) => Response.json(data, { status, headers })
    const unavailable = (status = 200) => result({ reply: null }, status)
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (req.method !== 'POST') return unavailable(405)
    const authorization = req.headers.get('authorization')
    if (!/^Bearer [^\s]{10,4096}$/.test(authorization || '')) return unavailable(401)
    if (
      !req.headers.get('content-type')?.startsWith('application/json') ||
      Number(req.headers.get('content-length')) > 512
    )
      return unavailable(400)
    if (env('SUPABASE_URL') !== project) return unavailable(503)
    try {
      const reader = req.body?.getReader()
      if (!reader) return unavailable(400)
      let raw = ''
      const decoder = new TextDecoder()
      while (true) {
        const part = await reader.read()
        if (part.done) break
        if (part.value.length > 512 || (raw += decoder.decode(part.value)).length > 512) {
          await reader.cancel()
          return unavailable(400)
        }
      }
      const body = JSON.parse(raw)
      if (
        !body ||
        typeof body.sid !== 'string' ||
        !/^desk-(Guided|Practice|Assessment)-[a-z0-9_-]{1,60}-\d{13}$/.test(body.sid) ||
        typeof body.id !== 'string' ||
        !uuid.test(body.id) ||
        Object.keys(body).length !== 2
      )
        return unavailable(400)
      const auth = await request(project + '/auth/v1/user', {
        headers: { apikey: env('SUPABASE_ANON_KEY'), authorization },
        redirect: 'error',
        signal: AbortSignal.timeout(2200),
      })
      if (!auth.ok) return unavailable(401)
      const { id: owner_id } = await auth.json()
      if (!uuid.test(owner_id)) return unavailable(401)
      const key = env('OPENAI_API_KEY'),
        model = env('OPENAI_MODEL') || 'gpt-4.1-mini'
      const secret = env('SUPABASE_SERVICE_ROLE_KEY')
      if (!key || !secret || !/^gpt-[\w.-]{1,75}$/.test(model)) return unavailable()
      const rpc = async (name, params) => {
        const r = await request(project + '/rest/v1/rpc/' + name, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(2200),
          headers: {
            apikey: secret,
            authorization: 'Bearer ' + secret,
            'content-type': 'application/json',
          },
          body: JSON.stringify(params),
        })
        if (!r.ok) throw Error('database')
        return r.status === 204 ? null : r.json()
      }
      const identity = { owner_id, turn: body.id }
      const input = await rpc('lab_ai_reserve', {
        ...identity,
        lab_session: body.sid,
        model_name: model,
        minute_cap: limit(env('AI_PER_MINUTE'), 6),
        day_cap: limit(env('AI_PER_DAY'), 60),
      })
      if (!input || input.limited || input.id !== body.id) return unavailable()
      const usage = await generate(input, providerFactory({ key, model, request }))
      await rpc('lab_ai_finish', {
        ...identity,
        result: usage.outcome,
        request_count: usage.attempts,
        tokens_in: usage.input,
        tokens_out: usage.output,
      })
      return result({ id: body.id, reply: usage.reply || null })
    } catch (error) {
      return unavailable(error instanceof SyntaxError ? 400 : 200)
    }
  }
}
