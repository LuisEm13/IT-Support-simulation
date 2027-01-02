import { mismatch } from './equipment.js'
export const specs = {
  case: ['Mid-tower chassis', 'Steel · ATX', [-1.2, 0, 0]],
  panel: ['Side panel', 'Chassis rails', [-1.2, 2.68, 0]],
  studs: ['Brass standoffs', 'Tray mounting holes', [-2.46, 0.19, -0.81]],
  board: ['Motherboard', 'ATX tray', [-2.46, 0.33, -0.81], 6],
  cpu: ['LGA processor', 'LGA 1700 socket', [-2.73, 0.55, -1.73]],
  paste: ['Thermal compound', 'CPU heat spreader', [-2.73, 0.7, -1.73]],
  cooler: ['CPU cooler', 'CPU retention bracket', [-2.73, 0.72, -1.73], 4],
  ram1: ['8 GB DDR5 · 1', 'DIMM A2', [-1.035, 0.52, -1.64]],
  ram2: ['8 GB DDR5 · 2', 'DIMM B2', [-0.575, 0.52, -1.64]],
  nvme: ['NVMe SSD', 'M.2 · 2280', [-2.79, 0.49, -0.22], 1],
  psu: ['650 W PSU', 'Lower PSU bay', [-3.76, 0.18, 2.48], 4],
  gpu: ['Graphics card', 'PCIe x16', [-2.34, 0.48, 0.54], 2],
  ssd: ['2.5″ SATA SSD', 'SSD sled', [1.52, 0.22, -2.12], 2],
  hdd: ['3.5″ hard disk', 'HDD cage', [1.52, 0.22, 0.34], 2],
  sata: ['SATA data pair', 'SATA 0 / 1', [0.16, 0.61, 0.82]],
  drive: ['Drive power', 'SATA power chain', [1.58, 0.49, 1.46]],
  atx: ['24-pin ATX', 'ATX_PWR', [0.015, 0.68, -1.72]],
  eps: ['8-pin CPU', 'EPS12V', [-3.84, 0.67, -2.83]],
  pcie: ['8-pin GPU', 'PCIe AUX', [-0.67, 1.96, 0.54]],
  front: ['Front panel leads', 'F_PANEL', [-0.28, 0.57, 1.28]],
  fan: ['120 mm fan', 'SYS_FAN', [1.55, 0.25, 2.55], 4],
  wrongCPU: ['AM5 processor', 'Socket AM5', [-2.73, 0.55, -1.73]],
  ddr4: ['8 GB DDR4', 'DDR4 DIMM', [-1.035, 0.52, -1.64]],
}
export const fit = Object.keys(specs).slice(2, -2)
export const take = [
  'eps',
  'atx',
  'pcie',
  'drive',
  'sata',
  'fan',
  'gpu',
  'hdd',
  'ssd',
  'nvme',
  'ram2',
  'ram1',
  'cooler',
  'paste',
  'cpu',
  'front',
  'board',
  'psu',
  'studs',
]
export const tips = {
  studs: 'Match the standoffs to the mounting holes on the tray.',
  board: 'Align the rear I/O with the cutout. Fasten the six mounting screws.',
  cpu: 'Drag the retention arm up. Hold the chip, turn it with R or the wheel and push it into the socket. Pull the arm closed.',
  paste: 'Place a small dot in the center of the heat spreader.',
  cooler: 'Seat the cooler over the compound. Tighten opposite corners in turn.',
  ram1: 'Use the second slot from the processor. Match the notch.',
  ram2: 'Use the fourth slot for the second memory channel.',
  nvme: 'Align the edge key with M.2 and secure the end.',
  psu: 'Seat the supply in the bottom bay with its fan facing the vent.',
  gpu: 'Use the long PCIe slot and secure the bracket.',
  ssd: 'Mount the solid state drive in the small upper sled.',
  hdd: 'Seat the hard drive in the lower cage.',
  sata: 'Route both data cables to SATA 0 and SATA 1.',
  drive: 'Connect the SATA power harness to both disks.',
  atx: 'Align the clip with the long connector beside the DIMMs.',
  eps: 'Use CPU power by the rear I/O. The GPU lead has different keying.',
  pcie: 'Snap the PCIe lead into the top of the graphics card.',
  front: 'Match the switch and LED header to the board markings.',
  fan: 'Secure the fan and connect the fan lead to SYS_FAN.',
}
export function prepareRig(w) {
  const down = w.lab === 'teardown'
  w.rig = {
    down,
    panel: true,
    live: down,
    ac: down,
    installed: down ? [...fit] : [],
    tray: [],
    checked: [],
    screws: {
      panel: 2,
      ...Object.fromEntries(fit.map((id) => [id, down ? specs[id][3] || 0 : 0])),
    },
    angle: { cpu: 90 },
    post: false,
    bios: false,
  }
  inventory(w)
}
function inventory(w) {
  const r = w.rig,
    pc = w.nodes.PC01,
    has = (id) => r.installed.includes(id)
  pc.hardware = {
    parts: r.installed.map((id) => specs[id][0]),
    ramGB: ['ram1', 'ram2'].filter(has).length * 8,
    gpu: has('gpu') ? 'PCIe graphics · 8 GB' : null,
    storageGB: (has('ssd') ? 512 : 0) + (has('hdd') ? 2000 : 0) + (has('nvme') ? 1000 : 0),
  }
  pc.on = r.live
  pc.powerState ??= { phase: r.live ? 'running' : 'off' }
  if (!r.live) pc.powerState = { phase: r.ac ? 'standby' : 'off' }
  pc.volume = pc.hardware.storageGB
  w.kit.post = r.post
}
export const screwCount = (id) => (id === 'panel' ? 2 : specs[id]?.[3] || 0)
export const secured = (r, id) =>
  r.installed.includes(id) &&
  !r.released?.[id] &&
  r.screws[id] === screwCount(id) &&
  !(id === 'cpu' && r.socketOpen)
export const nextPart = (r) =>
  r.down ? take.find((id) => r.installed.includes(id)) : fit.find((id) => !secured(r, id))
// Only independent connectors within the current assembly stage can swap order.
export function equivalent(first, id) {
  return (
    first === id ||
    [
      ['atx', 'eps', 'pcie', 'front'],
      ['drive', 'sata'],
    ].some((group) => group.includes(first) && group.includes(id))
  )
}
export function rigGoals(w) {
  const r = w.rig,
    ready = fit.every((id) => secured(r, id))
  const open = [
    'Remove the side panel',
    r.opened,
    'Drag the screwdriver to a screw head. Once engaged, drag left to loosen. Repeat for both screws, then slide the panel to the lower rack.',
  ]
  if (r.down)
    return [
      ['Shut down PC01', !r.live, 'Briefly press the case switch to request an orderly OS shutdown.'],
      ['Unplug the mains lead', !r.ac, 'Disconnect AC at the rear of the power supply.'],
      open,
      ...take.map((id) => [
        (id === 'paste'
          ? 'Clean off '
          : ['drive', 'sata', 'eps', 'atx', 'pcie', 'front'].includes(id)
            ? 'Disconnect '
            : 'Remove ') + specs[id][0],
        r.tray.includes(id),
        'Grab ' +
          specs[id][0] +
          '. ' +
          (screwCount(id) ? 'Remove its fasteners. ' : '') +
          'Move it to the parts tray.',
      ]),
      [
        'Inspect recovered components',
        r.checked.length === take.length,
        'Drag the magnifying glass over each item in the tray.',
      ],
    ]
  return [
    open,
    ...fit.map((id) => [
      (id === 'paste'
        ? 'Apply '
        : id === 'studs'
          ? 'Fit '
          : ['drive', 'sata', 'eps', 'atx', 'pcie', 'front'].includes(id)
            ? 'Connect '
            : 'Install ') + specs[id][0],
      secured(r, id),
      tips[id],
    ]),
    [
      'Final inspection',
      ready && r.checkedBuild,
      'Drag the magnifying glass over the center of the assembled PC.',
    ],
    [
      'Close and secure the case',
      ready && r.panel && r.screws.panel === 2,
      'Drag the panel from the lower rack onto the case. Hold the driver on each screw and slide right.',
    ],
    [
      'Connect AC and power on',
      r.live,
      'Drag the mains plug to the inlet. Hold the case switch and drag down.',
    ],
    [
      'Check POST and BIOS',
      r.bios && r.post && r.live && w.nodes.PC01.on,
      'Click the bench display above the chassis. During POST press F2, check RAM and storage, set NVMe SSD first and Save and Exit. Restart if the media check fails.',
    ],
  ]
}
export function rigAction(w, p, fail) {
  const r = w.rig,
    { op, id } = p,
    part = specs[id],
    first = nextPart(r)
  const ok = (msg) => {
    inventory(w)
    return msg
  }
  if (op === 'shutdown' && r.down) {
    if (!r.live) return fail('PC01 is already shut down.')
    r.live = false
    r.shutdown = 'os'
    return ok('OS shutdown complete. PC01 is off.')
  }
  if (op === 'ac') {
    if (r.ac === !r.down) return fail('AC lead is already in that position.')
    if (r.live) return fail('Do not unplug a running computer. Shut down first.')
    if (!r.down && (!r.panel || r.screws.panel !== 2 || !r.checkedBuild))
      return fail('Secure the cover before connecting mains power.')
    r.ac = !r.down
    return ok(r.ac ? 'AC lead connected.' : 'Mains lead disconnected.')
  }
  if (op === 'power' && !r.down) {
    if (r.live) return fail('PC01 is already running.')
    const conflict = fit.map((id) => mismatch(id, r.platform)).find(Boolean)
    if (conflict) return fail(conflict)
    const missing = ['psu', 'atx', 'eps', 'pcie', 'drive', 'front'].find((k) => !secured(r, k))
    if (missing) return fail('Power check failed · ' + specs[missing][0] + ' missing.')
    if (!r.ac || !r.checkedBuild || !r.panel || first)
      return fail('No power. Check the cover, inspection and AC connection.')
    r.live = true
    r.post = false
    inventory(w)
    w.nodes.PC01.firmware ??= { boot: 'USB', secure: true, virtualization: false }
    w.nodes.PC01.on = false
    w.nodes.PC01.powerState = { phase: 'starting', due: Date.now() + 500 }
    return 'Power on · click the bench display and press F2 during POST.'
  }
  if (op === 'check' && r.down) {
    if (!r.tray.includes(id)) return fail('Place the component in the tray before checking it.')
    if (!r.checked.includes(id)) r.checked.push(id)
    return ok(part[0] + ' · inspection logged.')
  }
  if (r.live || r.ac)
    return fail('Electrical hazard · shut down and unplug PC01 before opening the chassis.')
  if (op === 'screw') {
    if (!screwCount(id) || (id === 'panel' ? !r.panel : !r.installed.includes(id)))
      return fail('Nothing is seated at this mounting point.')
    if (
      id !== 'panel' &&
      (r.panel || (id !== first && !(p.loosen && !r.down && id === r.installed.at(-1))))
    )
      return fail('The fastener is obstructed. Check the removal sequence.')
    const loosen = id === 'panel' ? !r.closed : r.down || p.loosen
    if (loosen ? r.screws[id] === 0 : r.screws[id] === screwCount(id))
      return fail('No more fasteners to turn.')
    if (id !== 'panel') r.checkedBuild = false
    r.screws[id] += loosen ? -1 : 1
    return ok(part[0] + ' · ' + r.screws[id] + ' / ' + screwCount(id) + ' screws fitted.')
  }
  if (op === 'open') {
    if (!r.panel || r.screws.panel) return fail('The side panel is still secured by thumbscrews.')
    r.opened = true
    r.grounded = true
    r.panel = r.closed = false
    return ok('Panel parked · grounded ESD mat active.')
  }
  if (op === 'close' && !r.down) {
    if (!r.checkedBuild || first) return fail('Check the build before closing the cover.')
    r.panel = r.closed = true
    return ok('Side panel seated.')
  }
  if (r.panel) return fail('Side panel blocks access to the chassis.')
  if (op === 'inspectBuild' && !r.down) {
    if (first) return fail('Inspection failed · ' + specs[first][0] + ' missing or unsecured.')
    r.checkedBuild = true
    return ok('Fasteners, fan, drive and power paths verified.')
  }
  if (!part) return fail('Select a component.')
  if (op === 'remove') {
    if (!r.installed.includes(id)) return fail('This component is not installed.')
    if (!equivalent(r.down ? first : r.installed.at(-1), id))
      return fail('Stop · a cable or component is still attached. Pulling could damage the board.')
    if (r.screws[id]) return fail('Remove all retaining screws before lifting the part.')
    r.installed.splice(r.installed.indexOf(id), 1)
    r.checkedBuild = false
    if (r.down) r.tray.push(id)
    return ok(part[0] + ' removed.')
  }
  if (op === 'seat' && !r.down) {
    const conflict = mismatch(id, r.platform)
    if (conflict) return fail(conflict)
    if (['wrongCPU', 'ddr4'].includes(id))
      return fail('Incompatible ' + part[0] + '. This board requires LGA 1700 and DDR5.')
    if (p.slot !== id)
      return fail(
        id.startsWith('ram')
          ? 'Wrong DIMM slot for this channel.'
          : 'Connector mismatch · ' + part[0] + ' cannot seat here.',
      )
    if (r.installed.includes(id)) return fail('Slot already occupied.')
    if (!equivalent(first, id))
      return fail(
        first === 'studs'
          ? 'Missing standoffs · the board could short against the chassis.'
          : 'Blocked installation · check the preceding mount or fasteners.',
      )

    r.installed.push(id)
    return ok(part[0] + ' seated in ' + part[1] + '.')
  }
  return fail('Operation unavailable in this procedure.')
}
