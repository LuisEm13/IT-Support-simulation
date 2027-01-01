import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { authorize, endpoint, explain, load, ref, request } from './oauth.js'

export const tools = ['get_project_url', 'list_tables', 'list_migrations', 'list_extensions']
export const origin = 'https://' + ref + '.supabase.co'
export function decoded(result) {
  if (!result || result.isError) throw new Error('Database verification failed')
  if (result.structuredContent) return result.structuredContent
  const text = result.content?.find((c) => c.type === 'text')?.text?.trim()
  if (!text) throw new Error('Database verification failed')
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
export function verifyIdentity(result) {
  const data = decoded(result)
  const url = typeof data === 'string' ? data : (data.url ?? data.project_url)
  if (!url) throw new Error('MCP project identity unavailable')
  if (url !== origin && url !== origin + '/') throw new Error('Project mismatch')
}
export function verifyDatabase(result) {
  const data = decoded(result)
  const rows = Array.isArray(data) ? data : data.tables
  if (!Array.isArray(rows)) throw new Error('Database verification failed')
  return rows.length
}

// This connection cannot be redirected, select another project or execute SQL.
// Pick the arguments here, even if a caller passes extra fields.
export async function read(client, name) {
  if (!tools.includes(name)) throw new Error('No read tools')
  const args = name === 'list_tables' ? { schemas: ['public'], verbose: false } : {}
  const reply = await client.callTool({ name, arguments: args })
  if (reply.isError) throw new Error('Database verification failed')
  if (name === 'get_project_url') verifyIdentity(reply)
  return reply
}
export async function connect() {
  const session = load()
  if (!session.tokens) throw new Error('Login required')
  if (session.expiresAt <= Date.now() + 60000) await authorize(session)
  const client = new Client({ name: 'labdesk-read-only', version: '1.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(endpoint), {
    fetch: async (url, init) => {
      if (String(url) !== endpoint) throw new Error('Unexpected OAuth or MCP destination')
      if (session.expiresAt <= Date.now() + 30000) await authorize(session)
      const headers = new Headers(init?.headers)
      headers.set('Authorization', 'Bearer ' + session.tokens.access_token)
      const response = await request(url, { ...init, headers })
      if (response.status === 401) throw new Error('MCP login rejected')
      if (response.status === 403) throw new Error('Missing scope')
      return response
    },
  })
  try {
    await client.connect(transport)
    const { tools: advertised } = await client.listTools()
    const allowed = advertised.filter((t) => tools.includes(t.name))
    if (!['get_project_url', 'list_tables'].every((name) => allowed.some((t) => t.name === name)))
      throw new Error('No read tools')
    await read(client, 'get_project_url')
    return { client, allowed }
  } catch (error) {
    await client.close().catch(() => {})
    throw error
  }
}
export async function serve() {
  const { client, allowed } = await connect()
  const server = new Server({ name: 'it_lab', version: '1.0.0' }, { capabilities: { tools: {} } })
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: allowed.map((t) => ({
      name: t.name,
      description: t.name === 'list_tables' ? 'List public tables in Itlabproject.' : t.description,
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
    })),
  }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    try {
      if (Object.keys(params.arguments || {}).length || !allowed.some((t) => t.name === params.name))
        throw new Error('No read tools')
      return await read(client, params.name)
    } catch (e) {
      return { isError: true, content: [{ type: 'text', text: explain(e) }] }
    }
  })
  server.onclose = () => {
    client.close().catch(() => {})
  }
  await server.connect(new StdioServerTransport())
}
