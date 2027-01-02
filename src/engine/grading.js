import { rigGoals } from './rig.js'
import { roomGoals, cableGoals } from './wiring.js'
import {
  SITE,
  probe,
  hasRole,
  serviceOn,
  domainOK,
  reachable,
  access,
  dnsOK,
  linked,
} from './network.js'
import { cablePass, correctEnd } from './world.js'
import { deskGoals } from './desk.js'
import { evaluateIncident } from './performance.js'

export function objectives(w) {
  if (w.lab === 'office') return []
  if (w.rig) return rigGoals(w)
  if (w.room) return roomGoals(w)
  if (w.cable.physical) return cableGoals(w)
  const { DC01: dc, PC01: a, PC02: b } = w.nodes,
    e = w.evidence,
    clients = [a, b]
  const server = [
    [
      'Install Windows Server on DC01',
      dc.os,
      'Power on DC01. Let the server boot its attached installation media, review the disk and confirm installation. Sign in after restart.',
    ],
    [
      'Assign a static address',
      !dc.auto &&
        dc.ip !== '0.0.0.0' &&
        (w.version !== 2 ||
          (dc.ip === '192.168.50.10' &&
            dc.prefix === 24 &&
            dc.dns === dc.ip &&
            dc.gateway === '192.168.50.1')),
      'Use Network Settings › Edit. Choose Manual and enable IPv4. Enter IP and DNS 192.168.50.10, gateway 192.168.50.1, prefix 24.',
    ],
    [
      'Configure DNS and DHCP',
      dnsOK(w) && serviceOn(w, 'DHCP') && w.scope.active && (!w.version || e.dhcpVerified),
      'Use Add Roles and Features in Server Manager. Open DHCP and activate a scope from 100 to 199. Set DNS to DC01 itself. Then refresh DHCP status in Services or run Get-Service DHCPServer in PowerShell on DC01 to verify.',
    ],
  ]
  switch (w.lab) {
    case 'network':
      return [
        [
          'Inspect PC01’s IP configuration',
          e.config,
          'Open Command Prompt on PC01. Run ipconfig /all to inspect DNS and the gateway.',
        ],
        [
          'Test the default gateway',
          e.gateway && probe(w, a, a.gateway).ok,
          'Run ping 192.168.50.1. Successful replies isolate the issue above the local network.',
        ],
        [
          'Diagnose the failed DNS lookup',
          e.diagnosed,
          'Run nslookup portal.example.com before changing DNS. Compare the configured server with DC01.',
        ],
        [
          'Correct the DNS server',
          probe(w, a, SITE).ok,
          'In Network Settings choose Edit DNS. Enter 192.168.50.10 as preferred DNS and save.',
        ],
        [
          'Verify name resolution and connectivity',
          e.verified && probe(w, a, SITE).ok,
          'Run nslookup portal.example.com again, then ping portal.example.com.',
        ],
      ]
    case 'topology':
      return [
        ...(w.version >= 2
          ? [
              [
                'Inspect the branch patch panel',
                !!e.rack?.PP,
                'Open Rack view. Inspect the patch panel and follow the PC01 lead to its switch port.',
              ],
            ]
          : []),
        [
          'Restore PC01’s Ethernet link',
          linked(w, a),
          'In Rack view drag the loose PC01 plug up to its matching switch jack.',
        ],
        [
          'Place PC02 on the office VLAN',
          a.vlan === b.vlan &&
            (w.version !== 2 ||
              (w.nodes.SW01.ports?.[w.nodes.SW01.portMap.PC02]?.mode === 'access' &&
                w.nodes.SW01.ports[w.nodes.SW01.portMap.PC02].vlan === 1)) &&
            reachable(w, a, b),
          'In Topology open SW01 CLI. Check show interfaces for PC02. Use enable, configure terminal, interface gi0/' +
            w.nodes.SW01.portMap?.PC02 +
            ', switchport mode access, switchport access vlan 1, then end.',
        ],
        [
          'Test the gateway from PC01',
          e.gateway && probe(w, a, a.gateway).ok,
          'Choose PC01, switch to Desktop and run ping 192.168.50.1.',
        ],
        [
          'Verify access to the portal',
          e.site && probe(w, a, SITE).ok,
          'Run ping portal.example.com on PC01.',
        ],
      ]
    case 'server':
      return [
        ...server,
        [
          'Enable File Services and Backup',
          hasRole(w, 'File Services') && hasRole(w, 'Backup'),
          'Use the roles in Server Manager.',
        ],
        [
          'Create a server restore point',
          w.backup,
          'Open System Restore on DC01 and create a restore point.',
        ],
        [
          'Lease an address to PC01',
          e.renew && reachable(w, a, dc),
          'Switch to PC01 and run ipconfig /renew.',
        ],
      ]
    case 'ad':
      return [
        ...server,
        [
          'Promote DC01 to a domain controller',
          w.domain && hasRole(w, 'AD DS'),
          'Add AD DS in Server Manager. Enter training.local and promote DC01.',
        ],
        [
          'Create an OU, a user and a security group',
          w.users.length && w.groups.length && w.ous.length,
          'Open AD Users and Computers on DC01. Select New OU, then New user and New group.',
        ],
        [
          'Grant group access to a new share',
          hasRole(w, 'File Services') && w.users.some((u) => u.group && u.group === w.share.group),
          'Add File Services. In AD Users and Computers open user Properties to set a group. Create a share in Server Manager → File and Storage Services.',
        ],
        ...clients.map((d) => [
          'Join ' + d.id + ' and sign in',
          d.login && domainOK(w, d),
          'On ' +
            d.id +
            ' run ipconfig /renew. Open Domain Settings, join your domain and sign in with the new user.',
        ]),
        [
          'Apply screen lock policy to both clients',
          w.policy && clients.every((d) => d.policy),
          'Install Group Policy and enable screen lock in Group Policy Management on DC01. Run gpupdate on each client.',
        ],
        [
          'Read the share from both PCs',
          clients.every((d) => d.opened && access(w, d)),
          'Open the shared folder in File Explorer on each PC.',
        ],
        [
          'Establish a remote session',
          e.remote && dc.rdp,
          'Install Remote Desktop on DC01. Enable it in Settings, then connect in Settings from a signed-in PC.',
        ],
      ]
    case 'security':
      return [
        [
          'Inspect the alert and report phishing',
          e['Event Viewer'] && w.reported,
          'Open Event Viewer and Security. Compare the sender and attachment before reporting the suspicious email.',
        ],
        [
          'Isolate PC01 and quarantine the file',
          e.isolated && a.quarantine && (!w.version || e.scan),
          'In Windows Security run a quick scan, isolate the device, then quarantine the executable identified by the scan.',
        ],
        [
          'Restore connectivity with firewall enabled',
          a.firewall && linked(w, a),
          'Enable the firewall in Security and reconnect the adapter.',
        ],
        [
          'Enforce least privilege and account protections',
          w.min >= 12 && w.limit <= 3 && w.least,
          'Save a minimum of 12 characters, 3 attempts and standard user privileges.',
        ],
        [
          'Back up and restore system settings',
          a.backup && e.restored,
          'Open System Restore. Create a restore point, then restore it.',
        ],
      ]
    case 'os':
      return [
        [
          'Prepare bootable media',
          w.install.step >= 1,
          'Choose the target OS and prepare the USB drive.',
        ],
        [
          'Boot the installer',
          w.install.step >= 2,
          'Insert the USB, power on PC01, press F12 at POST and choose USB.',
        ],
        [
          'Partition and format the disk',
          w.install.step >= 4,
          'Use GPT and NTFS for Windows or ext4 for Ubuntu.',
        ],
        ['Create a local account', a.os, 'Choose a username to finish installation.'],
        [
          'Install the Ethernet driver',
          a.driver,
          'From Start open Device Manager and install the missing driver.',
        ],
        ['Bring the OS up to date', a.updates, 'Open Settings → Windows Update.'],
      ]
    case 'hardware':
      return [
        [
          'Install board, processor and cooler',
          [0, 1, 3].every((i) => w.kit.placed.includes(i)),
          'Fit the motherboard, then processor and heatsink.',
        ],
        [
          'Install memory, graphics, storage and PSU',
          [2, 4, 5, 6].every((i) => w.kit.placed.includes(i)),
          'Select a part and its matching slot.',
        ],
        [
          'Wire data, power and front panel',
          w.kit.placed.length === 10,
          'Attach SATA, power leads and the case switch.',
        ],
        [
          'Configure boot and pass POST',
          w.kit.post,
          'Choose the SATA SSD as boot device, then power on.',
        ],
      ]
    case 'cable':
      return [
        ...w.cable.ends.flatMap((side, i) => [
          [
            'Prepare end ' + (i ? 'B' : 'A'),
            side.stage >= 3,
            'Select the cable, strip its jacket and separate the pairs.',
          ],
          [
            'Arrange and terminate end ' + (i ? 'B' : 'A'),
            side.stage === 8 && side.wires.every((v, j) => v === correctEnd(w.cable, i)[j]),
            'Swap two wires at a time. Follow the chosen standard, straighten, trim and crimp.',
          ],
        ]),
        [
          'Pass the continuity test',
          cablePass(w.cable),
          'Run the tester. Cut and reterminate any failed ends.',
        ],
      ]
    case 'desk':
      return deskGoals(w)
  }
}
const completion = (goals) => Math.round((goals.filter((x) => x[1]).length / (goals.length || 1)) * 100)
export const percent = (w) => completion(objectives(w))
export function grade(w, threshold = 80, timedOut = false) {
  const goals = objectives(w)
  const missing = goals.filter((x) => !x[1]).map((x) => x[0])
  const score = Math.max(0, completion(goals) - Math.min(40, w.errors.length * 4))
  return {
    ...(w.lab === 'desk' ? { performance: evaluateIncident(w, score) } : {}),
    checks: goals.map(([name, done]) => ({ name, done: !!done })),
    score,
    passed: !timedOut && !missing.length && score >= threshold,
    missing,
    errors: w.errors,
    timedOut,
    threshold,
  }
}
