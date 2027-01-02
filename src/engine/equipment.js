import { specs } from './rig.js'
import { fixtures, tools } from './wiring.js'

// Nominal training units in mm, X/Y/Z in the model's rest pose. Bench grips are enlarged separately.
export const sizes = {
  case: [465, 212, 440],
  panel: [460, 4, 430],
  studs: [305, 6, 244],
  board: [305, 38, 244],
  cpu: [37.5, 5, 45],
  wrongCPU: [40, 5, 40],
  paste: [5, 1, 5],
  cooler: [95, 72, 95],
  ram1: [7, 35, 133],
  ram2: [7, 35, 133],
  ddr4: [7, 35, 133],
  nvme: [80, 3, 22],
  psu: [150, 86, 140],
  gpu: [285, 120, 48],
  ssd: [70, 7, 100],
  hdd: [102, 26, 147],
  fan: [120, 25, 120],
  sata: [14, 7, 12],
  drive: [23, 8, 16],
  front: [12, 9, 6],
  atx: [12, 18, 51],
  eps: [12, 18, 18],
  pcie: [12, 18, 18],
  screw: [6, 8, 6],
  driver: [36, 36, 214],
  tweezers: [12, 7, 130],
  Cat5e: [225, 50, 225],
  Cat6: [240, 55, 240],
  cutter: [65, 20, 165],
  stripper: [72, 22, 150],
  crimper: [82, 27, 210],
  tester: [106, 28, 142],
  plug: [12, 8, 22],
  SW01: [220, 44, 110],
  R01: [190, 155, 130],
  PP: [482, 44, 88],
  WA: [115, 25, 70],
  jack: [16, 20, 32],
  PC01: [650, 410, 420],
  LT01: [350, 242, 247],
  DC01: [192, 425, 475],
}
const info = {
  case: [
    'Protect and support the system',
    'Poor airflow or a pinched cable',
    'ATX · 305 mm card clearance',
  ],
  panel: ['Shield the internals', 'Loose rails can rattle', 'Two captive locations · side rails'],
  studs: ['Isolate the board from the chassis', 'Unexpected resets or shorts', 'Six mounting holes'],
  board: [
    'Route power and data between devices',
    'No POST or missing peripherals',
    'ATX · LGA 1700 · DDR5',
  ],
  cpu: ['Execute instructions', 'No POST or CPU diagnostic light', 'LGA 1700 · index triangle'],
  paste: [
    'Transfer heat across the cooler joint',
    'Temperature spikes under load',
    'Single application',
  ],
  cooler: [
    'Move heat away from the processor',
    'Thermal throttling or shutdown',
    'Four-point bracket · PWM',
  ],
  ram1: ['Store working data', 'Memory training failure or reduced capacity', '8 GB DDR5 · A2'],
  ram2: ['Provide the second memory channel', 'Reduced capacity or bandwidth', '8 GB DDR5 · B2'],
  psu: ['Supply regulated DC power', 'Intermittent resets under load', '650 W · ATX · sealed unit'],
  gpu: ['Render the display output', 'Blank display or artifacts', 'PCIe x16 · 8-pin auxiliary'],
  nvme: ['Hold the boot volume', 'Boot device unavailable', 'M.2 2280 · M key'],
  fan: ['Exchange chassis air', 'Rising case temperature', '120 mm · SYS_FAN'],
  tester: ['Compare both termination maps', 'Skipped, crossed or dark LEDs', '8P8C · master and remote'],
  plug: ['Terminate four twisted pairs', 'Intermittent link or open pin', '8P8C · strain relief'],
  driver: ['Turn retention screws', 'Slipping tip or damaged head', 'PH2 training driver'],
  tweezers: [
    'Handle small loose items on the mat',
    'Bent or misaligned tips',
    'Precision tips · inspection only',
  ],
  SW01: ['Forward frames between ports', 'No link or isolated station', '4 × RJ45'],
  R01: ['Route traffic off the local network', 'Gateway unreachable', 'LAN · RJ45'],
  PP: ['Terminate fixed building cable', 'Open path across the rack', 'Passive feed-through'],
  WA: ['Present the wall outlet', 'Loose patch lead', 'Passive feed-through'],
  PC01: ['Run desktop applications', 'No network service', 'Integrated Ethernet'],
  DC01: ['Serve directory and name requests', 'Clients cannot find the domain', 'Integrated Ethernet'],
  LT01: ['Provide a portable workstation', 'No link or blank display', 'Integrated Ethernet'],
  cutter: ['Trim to a square end', 'Uneven contacts', 'Insulated grips'],
  crimper: ['Press contacts through the insulation', 'Loose conductors', '8P8C die'],
  stripper: ['Score the outer jacket', 'Nicked conductors', 'Twisted-pair jacket'],
}
export function equipment(id) {
  const category = fixtures[id]
    ? 'Network equipment'
    : specs[id]
      ? 'Computer hardware'
      : id.startsWith('Cat')
        ? 'Cable'
        : 'Bench equipment'
  const mount = specs[id]?.[1] || (fixtures[id] ? fixtures[id][0] : category)
  const [purpose, symptom, interfaceName] =
    info[id] ||
    (id.startsWith('Cat')
      ? ['Carry a balanced Ethernet signal', 'Wire map failure or dropped link', id + ' · four pairs']
      : ['ssd', 'hdd'].includes(id)
        ? ['Store files and applications', 'Missing drive', 'SATA data + power']
        : id === 'wrongCPU'
          ? ['Execute instructions', 'Socket mismatch', 'AM5']
          : id === 'ddr4'
            ? ['Store working data', 'Key mismatch', 'DDR4']
            : ['screw', 'jack'].includes(id)
              ? ['Retain a mechanical connection', 'Loose connection', mount]
              : ['Provide a keyed connection', 'Disconnected or unstable device', mount])
  return {
    id,
    name: specs[id]?.[0] || fixtures[id]?.[0] || tools[id] || id,
    category,
    mm: sizes[id],
    purpose,
    symptom,
    interfaceName,
    mount,
  }
}
export const platform = {
  socket: 'LGA 1700',
  ram: 'DDR5',
  tray: 'ATX',
  clearance: 305,
  supply: 650,
  load: 465,
  sataPorts: 2,
}
export function mismatch(id, machine = platform) {
  const s = { ...platform, ...machine }
  if ((id === 'cpu' || id === 'wrongCPU') && s.socket !== (id === 'cpu' ? 'LGA 1700' : 'AM5'))
    return 'Incompatible processor socket.'
  if ((id.startsWith('ram') || id === 'ddr4') && s.ram !== (id === 'ddr4' ? 'DDR4' : 'DDR5'))
    return 'Incompatible memory key.'
  if (id === 'board' && s.tray !== 'ATX') return 'Incompatible tray mounting pattern.'
  if (id === 'gpu' && s.clearance < sizes.gpu[0]) return 'Card exceeds case clearance.'
  if ((id === 'psu' || id === 'gpu') && s.supply < s.load) return 'Power demand exceeds supply rating.'
  if (id === 'sata' && s.sataPorts < 2) return 'Two SATA ports required.'
  return ''
}
