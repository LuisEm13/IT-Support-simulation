import React, { useState } from 'react'
import { Button, useLab } from './ui'

import { linked, conflict, ipv6 } from './engine/network'
export function Action({ type, p, children, ...props }) {
  const { dispatch } = useLab()
  return (
    <Button kind="light" type="button" {...props} onClick={() => dispatch(type, p)}>
      {children}
    </Button>
  )
}
export function Field({ label, value, onChange, choices, type = 'text', ...rest }) {
  return (
    <label className={'field ' + (type === 'checkbox' ? 'checkfield' : '')}>
      {label}
      {choices ? (
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
          {choices.map((v) => (
            <option value={v} key={v}>
              {v || '— Select —'}
            </option>
          ))}
        </select>
      ) : type === 'checkbox' ? (
        <input
          aria-label={label}
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
          {...rest}
        />
      ) : (
        <input
          aria-label={label}
          type={type}
          value={value}
          onChange={(e) => onChange(type === 'number' ? +e.target.value : e.target.value)}
          {...rest}
        />
      )}
    </label>
  )
}
export function Form({ type, fields, submit, extra = {}, children }) {
  const { dispatch } = useLab(),
    [values, set] = useState(() => Object.fromEntries(fields.map(([key, label, v]) => [key, v])))
  return (
    <form
      className="formgrid"
      onSubmit={(e) => {
        e.preventDefault()
        dispatch(type, { ...values, ...extra })
      }}
    >
      {fields.map(([key, label, v, opts]) => (
        <Field
          key={key}
          label={label}
          value={values[key]}
          onChange={(value) => set({ ...values, [key]: value })}
          type={typeof v === 'boolean' ? 'checkbox' : typeof v === 'number' ? 'number' : 'text'}
          choices={opts}
        />
      ))}
      {children}
      <Button type="submit">{submit}</Button>
    </form>
  )
}
export function NetworkSettings() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device]
  const [v, set] = useState({ ...d }),
    [request, auto] = useState(false)
  return (
    <div className="stack">
      <div className="line">
        <strong>
          Ethernet · {conflict(w, d) ? 'IP conflict' : linked(w, d) ? 'Connected' : 'Disconnected'}
        </strong>
        <Action type="adapter">{d.adapter ? 'Disable' : 'Enable'}</Action>
      </div>
      <small>
        {d.mac} · {ipv6(d)} · VLAN {d.vlan}
      </small>
      <form
        className="formgrid"
        onSubmit={(e) => {
          e.preventDefault()
          dispatch('network', { ...v, request })
          auto(false)
        }}
      >
        <Field label="Computer name" value={v.host} onChange={(host) => set({ ...v, host })} />
        <Field
          label="IP assignment"
          choices={['Automatic (DHCP)', 'Manual']}
          value={v.auto ? 'Automatic (DHCP)' : 'Manual'}
          onChange={(x) => {
            set({ ...v, auto: x !== 'Manual' })
            auto(x !== 'Manual')
          }}
        />
        {['ip', 'prefix', 'gateway', 'dns', 'vlan'].map((key, i) => (
          <Field
            key={key}
            label={['IPv4 address', 'Subnet prefix', 'Default gateway', 'DNS server', 'VLAN'][i]}
            value={v[key]}
            type={i === 1 || i === 4 ? 'number' : 'text'}
            onChange={(value) =>
              set({
                ...v,
                [key]: value,
                auto: ['ip', 'prefix', 'gateway'].includes(key) ? false : v.auto,
              })
            }
          />
        ))}
        <Button>Apply settings</Button>
      </form>
      {['Router', 'Switch'].includes(d.kind) && (
        <Form
          type="route"
          fields={
            d.kind === 'Router'
              ? [
                  ['trunk', '802.1Q trunk', d.trunk],
                  ['routing', 'Inter-VLAN routing', d.routing],
                  ['nat', 'NAT', d.nat],
                  ['route', 'Static route /24', d.route],
                  ['nextHop', 'Next hop', d.nextHop || ''],
                ]
              : [['trunk', '802.1Q trunk', d.trunk]]
          }
          submit="Save forwarding"
        />
      )}
    </div>
  )
}
export function Security() {
  const {
      session: { w },
    } = useLab(),
    d = w.nodes[w.device]
  return (
    <div className="stack">
      <h4>Inbox · Report a suspicious message</h4>
      {[
        'updates@training.local · Scheduled maintenance',
        'billing@payrnents.example · Open Invoice.pdf.exe now',
      ].map((item, i) => (
        <Action key={item} type="report" p={{ id: i }}>
          {item}
          {i === 1 && w.reported ? ' · Reported' : ''}
        </Action>
      ))}
      <p>
        {d.infected
          ? 'Threat detected in Downloads'
          : d.quarantine
            ? 'Threat quarantined'
            : 'No active threats'}
      </p>
      <Action type="scan">Quick scan</Action>
      {d.scan && (
        <p>
          Last scan · {new Date(d.scan.time).toLocaleTimeString()} · {d.scan.count}{' '}
          {d.scan.count === 1 ? 'detection' : 'detections'} {d.scan.path}
        </p>
      )}
      <div className="flex gap-2 flex-wrap">
        <Action type="adapter">{d.adapter ? 'Isolate device' : 'Reconnect'}</Action>
        <Action type="quarantine" disabled={!d.infected}>
          Quarantine file
        </Action>
        <Action type="firewall">{d.firewall ? 'Disable' : 'Enable'} firewall</Action>
      </div>
      <Form
        type="harden"
        fields={[
          ['min', 'Minimum password length', w.min],
          ['limit', 'Lockout after attempts', w.limit],
          ['least', 'Standard user only', w.least],
        ]}
        submit="Save policy"
      />
    </div>
  )
}
