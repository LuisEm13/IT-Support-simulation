import React, { useState, useEffect } from 'react'
import { useLab, Header, Button } from './ui'
import { labs, tickets } from './engine/catalog'
import { db } from './cloud'
import { Field } from './Controls'
import { Chart } from './Records'
export default function Admin() {
  const { user, config, configure, say } = useLab(),
    [rows, set] = useState([]),
    [certs, load] = useState([]),
    [draft, edit] = useState(config),
    [error, fail] = useState('')
  const [totals, counts] = useState([])
  const reload = async () => {
    const { data, error } = await db
      .from('profiles')
      .select('id,display_name,is_admin,suspended,created_at')
    if (error) return fail(error.message)
    set(data)
    const summary = await db.rpc('lab_admin_summary')
    if (summary.error) return fail(summary.error.message)
    counts(summary.data)
    const c = await db.from('certificates').select('*')
    if (c.error) fail(c.error.message)
    else load(c.data)
  }
  useEffect(() => {
    reload()
  }, [])
  async function save() {
    const { error } = await db.from('lab_settings').update({ config: draft }).eq('id', 1)
    if (error) return fail(error.message)
    configure(draft)
    say('Settings saved. Users receive changes on sign-in.')
  }
  const change = async (table, id, value) => {
    const { error } = await db.from(table).update(value).eq('id', id)
    if (error) return fail(error.message)
    reload()
  }
  const toggle = (field, id) =>
    edit({
      ...draft,
      [field]: draft[field].includes(id) ? draft[field].filter((i) => i !== id) : [...draft[field], id],
    })
  return (
    <>
      <Header title="Administration" />
      {error && <p>{error}</p>}
      <div className="home">
        <section className="panel stack">
          <h2>Members and activity</h2>
          {rows.map((r) => (
            <div className="line flex-wrap" key={r.id}>
              <div>
                {r.display_name || r.id}
                <small>{new Date(r.created_at).toLocaleDateString()}</small>
              </div>
              {r.id !== user.id && (
                <>
                  <Button
                    kind="light"
                    onClick={() => change('profiles', r.id, { suspended: !r.suspended })}
                  >
                    {r.suspended ? 'Restore access' : 'Suspend'}
                  </Button>
                  <Button
                    kind="light"
                    onClick={() => change('profiles', r.id, { is_admin: !r.is_admin })}
                  >
                    {r.is_admin ? 'Remove admin' : 'Make admin'}
                  </Button>
                </>
              )}
            </div>
          ))}
          <h3>Passed attempts per path</h3>
          <Chart
            rows={Object.keys(labs).map((id) => ({
              name: id,
              value: totals.find((t) => t.lab === id)?.passes || 0,
            }))}
          />
        </section>
        <div className="cards">
          {[
            ['disabled', 'Enabled lab modules', labs],
            ['retired', 'Ticket scenarios', tickets],
          ].map(([field, name, list]) => (
            <section key={field} className="panel stack">
              <h3>{name}</h3>
              {Object.entries(list).map(([id, row]) => (
                <Field
                  key={id}
                  label={row[0]}
                  type="checkbox"
                  value={!draft[field].includes(id)}
                  onChange={() => toggle(field, id)}
                />
              ))}
            </section>
          ))}
          <section className="panel stack">
            <h3>Assessment and system settings</h3>
            <Field
              label="Passing score (%)"
              value={draft.pass}
              type="number"
              onChange={(pass) => edit({ ...draft, pass })}
            />
            <Field
              type="checkbox"
              label="Maintenance mode"
              value={draft.maintenance}
              onChange={(maintenance) => edit({ ...draft, maintenance })}
            />
            <Button disabled={draft.pass < 1 || draft.pass > 100} onClick={save}>
              Save all settings
            </Button>
          </section>
        </div>
        <section className="panel stack">
          <h2>Certificate registry</h2>
          {certs.map((c) => (
            <div key={c.id} className="line">
              {c.title} · {c.name}
              <Button onClick={() => change('certificates', c.id, { revoked: !c.revoked })}>
                {c.revoked ? 'Restore' : 'Revoke'}
              </Button>
            </div>
          ))}
          {!certs.length && <p>No issued certificates.</p>}
        </section>
      </div>
    </>
  )
}
