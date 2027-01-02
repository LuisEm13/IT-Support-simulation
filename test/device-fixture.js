import { act } from '../src/engine/world.js'
import { anchor, travel } from '../src/engine/direct.js'
import { contacts } from '../src/engine/mounts.js'
import { plan, fixtures } from '../src/engine/wiring.js'
import { LAN } from '../src/engine/network.js'
import assert from 'node:assert/strict'
export function operator(session) {
  const run = session.run || ((t, p) => act(session.w, t, p))
  const panel = (id, op, p = {}) => run('device', { id, op, ...p })
  const drag = (key, target) => {
    const site = contacts(session.w, key).find((t) => t.name === target)
    assert.ok(site, key + ' > ' + target)
    return run('shop', {
      op: 'gesture',
      key,
      target,
      start: anchor(session.w, key),
      at: site.at,
      motion: site.motion,
      path: 95,
      stroke: travel[site.motion] + 1,
      angle: 0,
    })
  }
  const settle = () => {
    for (let i = 0; i < 6; i++) {
      const pending = Object.values(session.w.nodes).filter((d) => d.powerState?.due)
      if (!pending.length) return
      for (const d of pending) d.powerState.due = 1
      run('device', { op: 'tick' })
    }
  }
  const mount = () => {
    for (const id of Object.keys(fixtures)) drag(id, id)
    for (const [a, b] of plan) {
      drag('cord:stock', a)
      drag('cord:loose', b)
    }
  }
  const power = () => {
    for (const id of ['SW01', 'PC01', 'R01', 'DC01']) drag('lead:AC', id + ':ac')
    drag('lead:AC', 'PC01:monitorAC')
    drag('lead:HDMI', 'PC01:hdmi')
    panel('PC01', 'psu')
    panel('PC01', 'monitor')
    panel('LT01', 'lid')
    for (const id of ['PC01', 'LT01', 'DC01', 'R01']) panel(id, 'power')
    settle()
  }
  const open = (id = 'PC01') => {
    panel(id, 'display')
    if (session.w.nodes[id].powerState.phase === 'locked') {
      panel(id, 'unlock')
      panel(id, 'signin', { pin: '2468' })
      settle()
    }
  }
  const configure = (v = {}) =>
    run('network', {
      host: 'PC01',
      ip: LAN + 100,
      dns: LAN + 10,
      prefix: 24,
      gateway: LAN + 1,
      auto: false,
      ...v,
    })
  const serial = (vlan = 1) => {
    if (!session.w.nodes.SW01.powerState.serial) drag('lead:COM', 'SW01:serial')
    open('SW01')
    panel('SW01', 'signin', { pin: '9600' })
    for (const line of [
      'enable',
      'conf t',
      'int gi0/1',
      'switchport mode access',
      'switchport access vlan ' + vlan,
      'end',
      'disable',
    ])
      run('ios', { line })
    panel('SW01', 'back')
  }
  const cmd = (line, shell = 'Command Prompt') => run('command', { line, shell })
  const verify = () => {
    cmd('ipconfig /all')
    for (const id of ['SW01', 'DC01', 'R01', 'LT01']) cmd('ping ' + session.w.nodes[id].ip)
    cmd('nslookup portal.example.com')
    cmd('cd Documents')
    cmd('echo 192.168.50.100/24 192.168.50.1 192.168.50.10 VLAN 1 > install.txt')
  }
  return { run, drag, panel, mount, power, open, configure, serial, cmd, verify, settle }
}
