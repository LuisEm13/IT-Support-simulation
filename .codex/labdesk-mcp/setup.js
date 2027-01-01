import { authorize, explain, ref } from './oauth.js'
import { connect, origin, read, decoded } from './server.js'
import {catalog} from '../../scripts/catalog.js'

// One-off operations through the same it_lab transport and identity check.
async function setup() {
  if (ref !== 'txbtnravlqseugsulzdk' || origin !== 'https://txbtnravlqseugsulzdk.supabase.co')
    throw new Error('Project mismatch')
  if (process.argv[2] === 'login') await authorize({},true)
  const {client}=await connect()
  try {
    await read(client,'get_project_url')
    const {tools}=await client.listTools()
    console.log('it_lab',origin,tools.map(t=>t.name).filter(x=>['execute_sql','apply_migration'].includes(x)))
    if(process.argv[2]==='inspect') {
      await catalog(client)
      if (process.argv.includes('--edge')) {
        const { inspectRelease } = await import('../../scripts/it-lab-release.js')
        await inspectRelease(client)
      }
    }
    if (process.argv[2]==='publish-customer' && process.argv.includes('--edge')) {
      const { publishCustomer } = await import('../../scripts/it-lab-release.js')
      await publishCustomer(client,process.argv[3])
    }
    if (process.argv[2]==='check-schema') {
      const { inspect } = await import('../../test/it-lab-live.js')
      await inspect(client)
    }
    if(process.argv[2]==='verify'){
      const {verify}=await import('../../test/it-lab-live.js')
      await verify(client)
    }
    if(process.argv[2]==='apply'){
      const {apply}=await import('../../scripts/it-lab-migrations.js')
      await apply(client,process.argv[3],process.argv[4])
    }
  } finally { await client.close() }
}
setup().catch(e=>{ console.error(explain(e)); process.exitCode=1 })
