import React, { useState } from 'react'
import { Button, useLab } from './ui'

import { ethernet as linked, conflict, ipv6, mask, prefixOf } from './engine/network'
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
export function NetworkSettings({ classic = false }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device]
  const [stage, go] = useState(classic ? 'connections' : 'summary')
  const [v, set] = useState({
    ...d,
    altDns: d.altDns || '',
    prefix: classic ? mask(d.prefix) : String(d.prefix),
  })
  const [enabled, enable] = useState(!d.auto)
  const field = (k, label) => (
    <Field label={label} value={v[k]} onChange={(value) => set({ ...v, [k]: value })} />
  )
  const status = !d.driver
    ? 'Driver missing'
    : !d.adapter
      ? 'Disabled'
      : !linked(w, d)
        ? 'Network cable unplugged'
        : conflict(w, d)
          ? 'IP conflict'
          : d.ip.startsWith('169.254.') || d.ip === '0.0.0.0'
            ? 'Unidentified network'
            : 'Connected'
  const reset = () => go(classic ? 'connections' : 'summary')
  return (
    <div className="stack">
      <div className="line">
        <strong>Ethernet · {status}</strong>
        <Action type="adapter">{d.adapter ? 'Disable' : 'Enable'}</Action>
      </div>
      <small>
        {d.mac} · {ipv6(d)} · {linked(w, d) ? '1.0 Gbps' : 'Link down'}
      </small>
      {stage === 'summary' ? (
        <>
          <div className="line">
            <strong>IP assignment</strong>
            <span>{d.auto ? 'Automatic (DHCP)' : 'Manual'}</span>
            <Button onClick={() => go('edit')}>Edit</Button>
          </div>
          <div>
            IPv4 address　{d.ip} / {d.prefix}
          </div>
          <div>Subnet mask　{mask(d.prefix)}</div>
          <div>Default gateway　{d.gateway}</div>
          <div className="line">
            <span>DNS servers　{[d.dns, d.altDns].filter(Boolean).join(', ')}</span>
            <button onClick={() => go('dns')}>Edit DNS</button>
          </div>
          <button onClick={() => go('connections')}>Advanced network settings</button>
        </>
      ) : stage === 'connections' ? (
        <>
          <h3>Network Connections</h3>
          <button className="settingrow" onClick={() => go('status')}>
            Ethernet
          </button>
        </>
      ) : stage === 'status' ? (
        <>
          <h3>Ethernet Status</h3>
          <p>
            IPv4 · {d.ip}　Gateway · {d.gateway}
          </p>
          <button onClick={() => go('properties')}>Properties</button>
        </>
      ) : stage === 'properties' || stage === 'protocol' ? (
        <>
          <h3>Ethernet Properties</h3>
          <p>This connection uses the following items</p>
          <button
            className={'settingrow ' + (stage === 'protocol' ? 'sel' : '')}
            onClick={() => go('protocol')}
          >
            Internet Protocol Version 4 (TCP/IPv4)
          </button>
          <button disabled={stage !== 'protocol'} onClick={() => go('classic')}>
            Properties
          </button>
        </>
      ) : (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const dnsOnly = stage === 'dns'
            const params = {
              host: d.host,
              ip: dnsOnly ? d.ip : v.ip,
              gateway: dnsOnly ? d.gateway : v.gateway || '0.0.0.0',
              prefix: dnsOnly ? d.prefix : prefixOf(v.prefix),
              dns: v.dns || '0.0.0.0',
              altDns: v.altDns,
              auto: dnsOnly ? d.auto : v.auto,
              request: !dnsOnly && v.auto,
            }
            if (dispatch('network', params)) reset()
          }}
        >
          <b>
            {stage === 'classic'
              ? 'Internet Protocol Version 4 Properties'
              : stage === 'dns'
                ? 'Edit DNS settings'
                : 'Edit IP settings'}
          </b>
          {stage === 'classic' ? (
            <>
              <label>
                <input
                  type="radio"
                  name="ip"
                  checked={v.auto}
                  onChange={() => set({ ...v, auto: true })}
                />{' '}
                Obtain an IP address automatically
              </label>
              <label>
                <input
                  type="radio"
                  name="ip"
                  checked={!v.auto}
                  onChange={() => {
                    enable(true)
                    set({ ...v, auto: false })
                  }}
                />{' '}
                Use the following IP address
              </label>
            </>
          ) : (
            stage !== 'dns' && (
              <>
                <Field
                  label="IP assignment"
                  choices={['Automatic (DHCP)', 'Manual']}
                  value={v.auto ? 'Automatic (DHCP)' : 'Manual'}
                  onChange={(x) => set({ ...v, auto: x !== 'Manual' })}
                />
                {!v.auto && <Field label="IPv4" type="checkbox" value={enabled} onChange={enable} />}
              </>
            )
          )}
          <div className="formgrid">
            {stage !== 'dns' && !v.auto && enabled && (
              <>
                {field('ip', 'IPv4 address')}
                {field('prefix', stage === 'classic' ? 'Subnet mask' : 'Subnet prefix or mask')}
                {field('gateway', 'Default gateway')}
              </>
            )}
            {(stage === 'dns' || (!v.auto && enabled)) && (
              <>
                {field('dns', 'Preferred DNS server')}
                {field('altDns', 'Alternate DNS server')}
              </>
            )}
          </div>
          <div className="line">
            <Button type="submit" disabled={stage !== 'dns' && !v.auto && !enabled}>
              {stage === 'classic' ? 'OK' : 'Save'}
            </Button>
            <button type="button" onClick={reset}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {['connections', 'status', 'protocol', 'properties'].includes(stage) && (
        <button onClick={() => go('summary')}>Ethernet details</button>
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
