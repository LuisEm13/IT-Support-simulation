import { rememberPorts, linkUp } from './ios.js'
import { refreshLinks, occupied, fixtures } from './wiring.js'
import { reachable, hasRole, dnsOK, linked, wire } from './network.js'

export const pairOf = (w, a, b) => w.links.find((row) => row.includes(a) && row.includes(b))
export function changePatch(w, a, b, fail = (s) => s) {
  if (!Object.hasOwn(w.nodes, a) || !Object.hasOwn(w.nodes, b) || a === b)
    return fail('Choose two different equipment ports.')
  const pair = pairOf(w, a, b)
  const sw = [a, b].includes('SW01'),
    peer = a === 'SW01' ? b : a
  const plant = w.plant
  if (plant && sw && fixtures[peer]) {
    // The rack end is the same lead that appears in Network Installation.
    const port = 'SW01:' + w.nodes.SW01.portMap?.[peer]
    const lead = occupied(plant, port)
    if (pair && lead && !plant.partial) {
      plant.partial = { a: lead.a === port ? lead.b : lead.a, lead: lead.lead, rackPeer: peer, port }
      plant.cables.splice(plant.cables.indexOf(lead), 1)
    } else if (!pair && plant.partial?.rackPeer === peer && !occupied(plant, plant.partial.port)) {
      const { port, a, lead } = plant.partial
      plant.cables.push({ a, b: port, lead, via: 'direct' })
      plant.partial = null
    } else
      return fail(
        'This cable is routed through the patch field. Check the loose end in Network Installation.',
      )
    const other = w.links.filter(([x, y]) => !fixtures[x] || !fixtures[y])
    const view = { nodes: w.nodes, room: plant }
    refreshLinks(view)
    w.links = view.links
    w.links.push(...other)
  } else if (pair) w.links.splice(w.links.indexOf(pair), 1)
  else w.links.push([a, b])
  Object.values(w.nodes).forEach((n) => rememberPorts(w, n))
  return pair ? 'Cable disconnected.' : 'Ethernet cable attached.'
}
export function rackAction(w, p, fail) {
  const rack = (w.rack ??= { ups: true, storage: true })
  if (p.unit === 'UPS') {
    if (rack.ups) {
      rack.restore = Object.values(w.nodes)
        .filter((d) => ['Server', 'Router', 'Switch'].includes(d.kind) && d.on)
        .map((d) => d.id)
      for (const id of rack.restore) {
        const d = w.nodes[id]
        d.on = false
        d.running = []
        d.login = ''
      }
      rack.ups = false
      return 'UPS output off. Rack devices lost power.'
    }
    rack.ups = true
    for (const id of rack.restore || []) if (w.nodes[id]) w.nodes[id].on = true
    return 'UPS output restored. Check the link lights and services.'
  }
  if (!rack.ups) return fail('No UPS output. Restore rack power first.')
  if (p.unit === 'NAS') {
    rack.storage = !rack.storage
    if (!rack.storage) for (const d of Object.values(w.nodes)) d.opened = ''
    return rack.storage
      ? 'Storage array online.'
      : 'Storage array offline. Network shares and backup are unavailable.'
  }
  return fail('Unknown infrastructure device.')
}
export function inspectRack(w, id) {
  w.evidence.rack ??= {}
  w.evidence.rack[id] = true
  const d = w.nodes[id]
  if (d)
    return (
      d.host +
      ' · ' +
      (!d.on ? 'Power off' : !d.adapter ? 'Adapter disabled' : linked(w, d) ? 'Link up' : 'No carrier')
    )
  if (id === 'UPS') return w.rack?.ups === false ? 'UPS · output disabled' : 'UPS · output enabled'
  if (id === 'NAS')
    return w.rack?.storage === false || w.rack?.ups === false ? 'Storage offline' : 'Storage online'
  return 'Patch panel · ' + w.links.filter((r) => r.includes('SW01')).length + ' active patch leads.'
}
export function health(w) {
  const a = w.nodes.PC01,
    dc = w.nodes.DC01
  return [
    [
      'Switch',
      ['SW01', 'R01'].every((id) => w.nodes[id].on) &&
        linkUp(w, 'SW01', 'R01') &&
        !!pairOf(w, 'SW01', 'R01'),
    ],
    ['PC01 Ethernet', linked(w, a)],
    ['PC01 to DC01', reachable(w, a, dc)],
    ['DNS', dnsOK(w) && a.dns === dc.ip && reachable(w, a, dc)],
    ['DHCP', hasRole(w, 'DHCP') && !w.stopped?.DHCP && w.scope.active && dc.on && wire(w, a, dc)],
    [
      'Domain',
      !!w.domain &&
        hasRole(w, 'AD DS') &&
        dc.on &&
        !w.stopped?.['AD DS'] &&
        dnsOK(w) &&
        reachable(w, a, dc) &&
        !w.noZone,
    ],
    ['Storage array', w.rack?.ups !== false && w.rack?.storage !== false],
  ]
}
