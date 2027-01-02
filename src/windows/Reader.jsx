import React, { useState } from 'react'
import { useLab } from '../ui'
import { Field } from '../Controls'
import { FileText } from 'lucide-react'
export function Reader() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    step = d.installer?.stage
  const [scope, set] = useState('Current user')
  const action = (op, label) => <button onClick={() => dispatch('app', { op, scope })}>{label}</button>
  if (d.apps.includes('PDF Reader'))
    return (
      <div>
        <b>PDF Reader</b> · {d.reader?.scope || 'Installed'}{' '}
        <button onClick={() => dispatch('uninstall')}>Uninstall PDF Reader</button>
      </div>
    )
  if (!step) return action('launch', 'Open PDF Reader Setup')
  return (
    <div className="stack" role="group" aria-label="PDF Reader Setup">
      <FileText size={36} />
      <h3>PDF Reader Setup</h3>
      {step === 'welcome' ? (
        <>
          <p>This installer adds a PDF viewer for documents on {d.host}.</p>
          {action('next', 'Next')}
        </>
      ) : step === 'options' ? (
        <>
          <Field
            label="Install for"
            value={scope}
            onChange={set}
            choices={['Current user', 'All users']}
          />
          {action('review', 'Next')}
        </>
      ) : step === 'confirm' ? (
        <>
          <p>
            {d.installer.scope} · {d.installer.scope === 'All users' ? 'Program Files' : 'Local AppData'}{' '}
            / PDF Reader
          </p>
          {action('install', 'Install')}
        </>
      ) : step === 'installing' ? (
        <>
          <progress />
          <p>Copying files…</p>
        </>
      ) : (
        <>
          <p>Ready to register PDF Reader. After setup, verify a PDF in File Explorer.</p>
          {action('finish', 'Finish')}
        </>
      )}
      {action('cancel', 'Cancel setup')}
    </div>
  )
}
