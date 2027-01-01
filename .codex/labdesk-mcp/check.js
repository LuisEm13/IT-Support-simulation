import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { getCACertificates, setDefaultCACertificates } from 'node:tls'
import { authorize, explain, ref, signedInBefore } from './oauth.js'
import { tools, read, verifyDatabase } from './server.js'

// Exercise the same stdio command used by Codex. Checking registration or a
// cached login alone cannot prove that the project database is reachable.
export async function verify(transport, login) {
  if (login) {
    // npm runs the parent without the adapter's --use-system-ca flag.
    setDefaultCACertificates([...getCACertificates('default'), ...getCACertificates('system')])
    await authorize({}, true)
  }
  if (!signedInBefore()) throw new Error('Login required')
  const client = new Client({ name: 'labdesk-mcp-check', version: '1.0.0' })
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: transport.args,
        env: { LOCALAPPDATA: process.env.LOCALAPPDATA, SystemRoot: process.env.SystemRoot },
      }),
    )
    const advertised = (await client.listTools()).tools
    if (!advertised.length || advertised.some((t) => !tools.includes(t.name)))
      throw new Error('No read tools')
    await read(client, 'get_project_url')
    console.log('MCP verified project', ref)
    // The local server fixes the public schema and rejects caller arguments.
    const count = verifyDatabase(await client.callTool({ name: 'list_tables', arguments: {} }))
    console.log('MCP public schema read passed. Table count', count)
  } finally {
    await client.close()
  }
}

export function reportError(error) {
  console.error('LabDesk MCP check failed.', explain(error))
  console.error('For a missing or expired login, run npm.cmd run mcp:login.')
  process.exitCode = 1
}
