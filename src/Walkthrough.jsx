import React, { useState, useEffect } from 'react'
import { MousePointer2 } from 'lucide-react'
import { taskFor } from './physical/procedure'
import { direction } from './engine/direct'
import { contacts } from './engine/mounts'

function steps(w, i) {
  if (w.screen) {
    const state = w.nodes[w.screen].powerState
    if (state.phase === 'locked') return ['Click to sign in']
    if (state.phase === 'login' || (state.serial && !state.authorized))
      return ['Training PIN', 'Sign in']
    if (w.rig) return ['F2 · Setup', 'Boot priority', 'Save and Exit']
    if (w.screen === 'PC01' && i === 13)
      return [
        'Start menu',
        'Settings',
        'Network & Internet',
        'Ethernet',
        'Edit',
        'IP assignment',
        'IPv4',
        'IPv4 address',
        'Subnet prefix or mask',
        'Default gateway',
        'Preferred DNS server',
        'Save',
      ]
    if (w.screen === 'SW01' && i === 14) return ['Command line']
    return w.screen === 'PC01' && i === 15 ? ['Command Prompt', 'Command line'] : ['Back to Bench']
  }
  if (w.rig || w.room || w.cable.physical) {
    const task = taskFor(w)
    const t = task.key && contacts(w, task.key).find((v) => v.name === task.target)
    return t
      ? [
          task.text,
          'Hold the object over ' + t.label + '.',
          direction[t.motion] +
            (t.motion === 'drop' ? ' over the contact.' : ' until the ring fills, then release.'),
        ]
      : [task.text]
  }
  const deploy = [
    ['DC01', 'Power on DC01', 'Install Windows Server', 'Confirm installation'],
    [
      'DC01',
      'Network Settings',
      'Edit',
      'IP assignment',
      'IPv4',
      'IPv4 address',
      'Preferred DNS server',
      'Save',
    ],
    [
      'DC01',
      'Server Manager',
      'Manage',
      'Add Roles and Features',
      'DHCP',
      'Next',
      'Install',
      'Close',
      'DHCP',
      'First host',
      'Last host',
      'Activate scope',
      'Save scope',
      'Start menu',
      'Services',
    ],
  ]
  const paths = {
    network: [
      ['PC01', 'Command Prompt', 'Command line'],
      ['PC01', 'Command Prompt', 'Command line'],
      ['PC01', 'Command Prompt', 'Command line'],
      ['PC01', 'Settings', 'Network & Internet', 'Ethernet', 'Edit DNS', 'Preferred DNS server', 'Save'],
      ['PC01', 'Command Prompt', 'Command line'],
    ],
    topology: [
      ['Rack view', 'Inspect PP'],
      ['Rack view', 'Lift the loose PC01 plug into its switch jack.'],
      ['Topology', 'Select SW01', 'Open CLI', 'Command line'],
      ['PC01', 'Command Prompt', 'Command line'],
      ['PC01', 'Web Browser', 'Go'],
    ],
    server: [
      ...deploy,
      [
        'DC01',
        'Server Manager',
        'Manage',
        'Add Roles and Features',
        'File Services',
        'Backup',
        'Next',
        'Install',
      ],
      ['DC01', 'Start menu', 'System Restore', 'Create restore point'],
      ['PC01', 'Command Prompt', 'Command line'],
    ],
    ad: [
      ...deploy,
      ['DC01', 'Server Manager', 'Forest root domain', 'Promote DC01'],
      ['DC01', 'Directory', 'New OU', 'New user', 'New group'],
      [
        'DC01',
        'Directory',
        'Properties',
        'Security group',
        'Server Manager',
        'File and Storage Services',
      ],
      ...['PC01', 'PC02'].map((id) => [
        id,
        'Command Prompt',
        'Command line',
        'Directory',
        'Domain name',
        'Join domain',
        'Domain username',
        'Sign in',
      ]),
      ['DC01', 'Group Policy Management', 'Enable screen lock policy', 'Apply policy'],
      ['PC01', 'Launch File Explorer', 'Look under Network for the DC01 share.'],
      ['DC01', 'Settings', 'Enable Remote Desktop', 'PC01', 'Settings', 'Connect to DC01'],
    ],
    security: [
      ['PC01', 'Start menu', 'Event Viewer', 'Security', 'Start menu', 'Windows Security'],
      ['Start menu', 'Windows Security', 'Quick scan', 'Isolate device', 'Quarantine file'],
      ['Enable firewall', 'Reconnect'],
      ['Minimum password length', 'Lockout after attempts', 'Standard user only', 'Save policy'],
      ['Start menu', 'System Restore', 'Create restore point', 'Restore system settings'],
    ],
    os: [
      ['Installation media', 'Prepare bootable USB'],
      ['Insert installation USB', 'Power on PC01', 'F12 · Boot menu', 'USB'],
      ['Partition table', 'Size (GB)', 'Create partition', 'Filesystem', 'Format disk'],
      ['Local account', 'Finish installation'],
      ['Start menu', 'Device Manager', 'Install Ethernet driver'],
      ['Settings', 'Windows Update', 'Install Windows updates'],
    ],
    desk: [
      w.support.claimed && !w.support.escalated
        ? ['Incident', 'Incident category', 'Incident impact', 'Incident urgency', 'Incident priority']
        : ['Incident', w.support.escalated ? 'Reclaim' : 'Claim ticket'],
      ['Incident', 'Conversation', 'Reply to requester', 'Send reply'],
      ['Remote workspace', 'Start menu'],
      ['Incident', 'Resolution', 'Root cause'],
      ['Remote workspace', 'Start menu'],
      ['Incident', 'Conversation', 'Reply to requester', 'Send reply'],
      ['Incident', 'Resolution', 'Resolution summary', 'Close ticket'],
    ],
  }
  return paths[w.lab]?.[i] || []
}
export default function Walkthrough({ w, index }) {
  const path = steps(w, index)
  const [n, move] = useState(-1),
    label = path[n]
  const physical = !w.screen && (w.rig || w.cable.physical || w.room)
  useEffect(() => {
    if (!label || physical) return
    let last
    function mark() {
      const all = [
        ...document.querySelectorAll(
          '.station :is(button,select,input,textarea,[role=button]),[role=menu] button,.osdialog button,.osdialog input',
        ),
      ]
      const el = all.find(
        (item) =>
          !item.closest('.labguide') &&
          item.getClientRects().length &&
          [item.getAttribute('aria-label'), item.title, item.textContent.trim()].includes(label),
      )
      if (last === el) return
      last?.classList.remove('locate')
      if (el) {
        el.classList.add('locate')
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
      last = el
    }
    mark()
    const timer = setInterval(mark, 400)
    return () => {
      clearInterval(timer)
      last?.classList.remove('locate')
    }
  }, [label, !!physical])
  if (!path.length) return null
  if (!label)
    return (
      <button className="tourlink" onClick={() => move(0)}>
        <MousePointer2 size={14} />
        Walk me through it
      </button>
    )
  return (
    <div className="tourstep">
      <small>
        {physical ? 'Bench motion' : 'Find the control'} · {n + 1} of {path.length}
      </small>
      <b>{label}</b>
      <div>
        <button onClick={() => move(-1)}>Close</button>
        {n > 0 && <button onClick={() => move(n - 1)}>Back</button>}
        <button onClick={() => move(n === path.length - 1 ? -1 : n + 1)}>
          {n === path.length - 1 ? 'End cues' : 'Next cue'}
        </button>
      </div>
    </div>
  )
}
