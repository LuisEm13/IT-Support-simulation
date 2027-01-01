import React, { useState, useEffect } from 'react'
import { useLab, Header, Button, options } from './ui'
import { db } from './cloud'
import { Avatar } from './PrivateFiles'
import { Field } from './Controls'
export function Account() {
  const { data, update, user, status, go, say, signOut, retrySave } = useLab(),
    [name, set] = useState(data.name)
  return (
    <>
      <Header title="Profile & settings" />
      <div className="cards">
        <div className="panel stack">
          {user && <Avatar />}
          <Field label="Student name" value={name} onChange={set} maxLength={55} />
          <Field
            label="Default lab mode"
            choices={options}
            value={data.preference}
            onChange={(value) => update((s) => (s.preference = value))}
          />
          <Button
            disabled={!name.trim()}
            onClick={() => {
              update((s) => (s.name = name.trim()))
              say(user ? 'Saving profile…' : 'Profile saved.')
            }}
          >
            Save profile
          </Button>
        </div>
        <div className="panel stack">
          <h3>{user?.email || 'Guest account'}</h3>
          <p>{status}</p>
          {user && status.includes('Sync failed') && <Button onClick={retrySave}>Retry save</Button>}
          <p>
            {user
              ? 'Each account has a separate saved workspace.'
              : db
                ? 'Your guest progress is saved in this browser. Signing in opens a separate workspace.'
                : 'Local mode is active. Your progress stays in this browser. Cloud sign-in and sync are off.'}
          </p>
          {user ? (
            <Button
              onClick={async () => {
                await signOut()
                go('dashboard')
              }}
            >
              Sign out
            </Button>
          ) : (
            db && <Button onClick={() => go('login')}>Sign in or create account</Button>
          )}
        </div>
        <div className="panel stack">
          <h3>Verify a certificate</h3>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              location.hash = 'verify/' + encodeURIComponent(e.target.elements.code.value.trim())
              go('verify')
            }}
          >
            <input name="code" placeholder="Verification ID" required />
            <Button kind="light">Look up certificate</Button>
          </form>
        </div>
      </div>
    </>
  )
}
export function Verify() {
  const { data } = useLab(),
    id = location.hash.split('/')[1],
    [state, set] = useState('Checking verification ID…')
  useEffect(() => {
    async function check() {
      const local = data.certs.find((c) => c.id === id)
      if (db && /^[\da-f-]{36}$/i.test(id)) {
        const { data: record } = await db.rpc('lab_verify', { code: id })
        if (record) {
          set(
            record.revoked
              ? 'This certificate has been revoked.'
              : record.title +
                  ' · ' +
                  record.name +
                  ' · ' +
                  new Date(record.date).toLocaleDateString() +
                  ' · Verified training record',
          )
          return
        }
      }
      set(
        local
          ? local.title + ' · ' + local.name + ' · Local training record only'
          : 'No matching certificate found. Check the ID or cloud connection.',
      )
    }
    check()
  }, [id])
  return (
    <section className="panel stack">
      <h1>Certificate verification</h1>
      <p>{id}</p>
      <strong>{state}</strong>
    </section>
  )
}
