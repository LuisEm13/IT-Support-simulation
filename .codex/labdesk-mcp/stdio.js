import { serve } from './server.js'
import { explain } from './oauth.js'

serve().catch((error) => {
  console.error('LabDesk MCP:', explain(error))
  process.exitCode = 1
})
