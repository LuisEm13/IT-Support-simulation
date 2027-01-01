import React, { useState, useEffect } from 'react'
import { Glyph } from './Chrome'
import { usePanel } from './usePanel'
import { useLab } from '../ui'
import { Button } from '../ui'
export default function ServerSetup() {
  const { dispatch, session } = useLab()
  const [stage, select] = usePanel('serverSetup', 0),
    [progress, set] = useState(0)
  useEffect(() => {
    if (stage !== 2) return
    if (progress === 100) {
      select(0)
      dispatch('serverInstall')
      return
    }
    const timer = setTimeout(() => set(progress + 10), 115)
    return () => clearTimeout(timer)
  }, [stage, progress])
  return (
    <section className="bootwizard">
      <div className="dialogtitle">
        <Glyph name="Server Manager" />
        Windows Server Setup
      </div>
      <section>
        {stage === 0 ? (
          <>
            <h2>Windows Server 2022</h2>
            <b>Standard · Desktop Experience</b>
            <p>
              Booted from installation media on DC01. The server will start with no roles configured.
            </p>
            <Button onClick={() => select(1)}>Install Windows Server</Button>
          </>
        ) : stage === 1 ? (
          <>
            <h2>Confirm a clean installation</h2>
            <div className="driveinfo">DC01 · Disk 0 · 256 GB · GPT / NTFS</div>
            <p>
              {session.mode === 'Assessment'
                ? 'This assessment has its own devices.'
                : 'This replaces the simulated DC01, domain and client memberships in your ' +
                  session.mode +
                  ' office. Files on your real computer are unaffected.'}
            </p>
            <div className="line">
              <Button kind="light" onClick={() => select(0)}>
                Back
              </Button>
              <Button onClick={() => select(2)}>Confirm installation</Button>
            </div>
          </>
        ) : (
          <>
            <h2>Installing Windows Server</h2>
            <progress value={progress} max={100} />
            <p>
              {progress < 60 ? 'Copying files' : 'Preparing Server Manager'} · {progress}%
            </p>
          </>
        )}
      </section>
    </section>
  )
}
