import React, { useState, useEffect } from 'react'
import { CheckCircle2, XCircle, MinusCircle } from 'lucide-react'
import {
  SITE,
  pathBetween,
  linked,
  wire,
  reachable,
  devices,
  resolve,
  dnsOK,
  probe,
  ipv6,
  mask,
} from './engine/network'
import { useLab, Button } from './ui'
import { Field } from './Controls'
export function Packet() {
  const {
      session: { w, mode },
    } = useLab(),
    d = w.nodes[w.device],
    dc = w.nodes.DC01
  const [protocol, pick] = useState('HTTPS'),
    [sent, transmit] = useState(false)
  const gateway = devices(w).find((n) => n.ip === d.gateway && n.kind === 'Router')
  const dest = protocol === 'HTTPS' ? gateway : dc
  const layers = [
    ['Physical', 'Copper Ethernet', linked(w, d), 'Check the cable and powered ports.'],
    [
      'Data link',
      'VLAN ' + d.vlan + ' · ' + d.mac,
      !!dest && wire(w, d, dest),
      'Check VLAN membership and trunk settings.',
    ],
    [
      'Network',
      'IPv4 ' + d.ip + '/' + d.prefix + ' · ' + mask(d.prefix),
      reachable(w, d, dest),
      'Inspect your subnet, duplicate IPs and gateway.',
    ],
    [
      'Transport',
      protocol === 'HTTPS' ? 'TCP destination port 443' : 'UDP destination port 53',
      protocol === 'HTTPS' ? gateway?.nat : [d.dns, d.altDns].includes(dc.ip),
      protocol === 'HTTPS'
        ? 'The router must translate the private address.'
        : 'Packets must reach the configured resolver.',
    ],
    ['Session', protocol === 'HTTPS' ? 'Web session' : 'Connectionless query', true, ''],
    ['Presentation', protocol === 'HTTPS' ? 'TLS record' : 'DNS wire format', true, ''],
    [
      'Application',
      protocol === 'HTTPS' ? 'GET ' + SITE : 'A record for ' + SITE,
      protocol === 'HTTPS' ? probe(w, d, SITE).ok : !!resolve(w, d, SITE) && dnsOK(w),
      'Check the DNS role on DC01 and the preferred resolver.',
    ],
  ]
  const [paused, pause] = useState(false),
    [position, step] = useState(0)
  const hops = pathBetween(w, d, dest)
  const path = hops.length ? hops : [d.id, '×']
  const first = layers.findIndex((l) => !l[2])
  useEffect(() => {
    if (!sent || paused || position >= path.length) return
    const timer = setTimeout(() => step((i) => Math.min(i + 1, path.length)), 540)
    return () => clearTimeout(timer)
  }, [sent, paused, position, path.length])
  return (
    <div className="stack">
      <p>
        Trace a simulated request across the OSI layers. Results follow the selected adapter and live
        topology.
      </p>
      <strong>
        {d.host} · IPv6 link-local {ipv6(d)}
      </strong>
      <div className="line">
        <Field
          label="Traffic"
          choices={['HTTPS', 'DNS']}
          value={protocol}
          onChange={(v) => {
            pick(v)
            transmit(false)
          }}
        />
        <Button
          onClick={() => {
            step(0)
            transmit(true)
          }}
        >
          Trace request
        </Button>
      </div>
      <div className="line">
        <button onClick={() => pause(!paused)}>
          {paused ? 'Resume real time' : 'Pause for step mode'}
        </button>
        <button
          disabled={!sent || position >= path.length}
          onClick={() => {
            pause(true)
            step(position + 1)
          }}
        >
          Next hop
        </button>
      </div>
      {sent && (
        <>
          <b>
            {protocol} · {d.host} → {dest?.host || 'No route'} {protocol === 'HTTPS' ? '→ ' + SITE : ''}
          </b>
          <div className="packetSteps">
            {path.map((id, i) => (
              <span key={id} className={i === position ? 'traveling' : i < position ? 'visited' : ''}>
                {w.nodes[id]?.host || 'Dropped'}
              </span>
            ))}
          </div>
          <ol>
            {path.slice(0, position + 1).map((id, i) => (
              <li key={i}>
                {i + 1} ·{' '}
                {id === '×'
                  ? 'Frame dropped'
                  : id +
                    ' · ' +
                    (i === 0 ? 'Transmit' : i === path.length - 1 ? 'Receive' : 'Forward frame')}
              </li>
            ))}
          </ol>
          {position >= path.length && (
            <strong>{first < 0 ? 'Response received' : 'Dropped · ' + layers[first][0]}</strong>
          )}
        </>
      )}
      {sent &&
        layers.map(([label, detail, ok, hint], i) => {
          const skip = first >= 0 && first < i,
            I = skip ? MinusCircle : ok ? CheckCircle2 : XCircle
          return (
            <div className="goal" key={label}>
              <I size={18} color={skip ? '#8998af' : ok ? '#09976b' : '#d93e55'} />
              <div>
                <strong>
                  {i + 1} · {label}
                </strong>
                <small>{skip ? 'Waiting for lower layers' : detail}</small>
                {!skip && !ok && mode !== 'Assessment' && <small>{hint}</small>}
              </div>
            </div>
          )
        })}
    </div>
  )
}
