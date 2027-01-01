import React, { useState, useEffect } from 'react'
import { Form } from '../Controls'
import { useLab } from '../ui'
import { Usb, Monitor, HardDrive, UserRound, Check } from 'lucide-react'
const steps = [
  [
    'Create installation media',
    'Installation media',
    'os',
    'Windows 11',
    ['Windows 11', 'Windows 10', 'Ubuntu'],
    'Prepare bootable USB',
    Usb,
  ],
  [
    'Firmware boot priority',
    'BIOS first boot device',
    'boot',
    'SSD',
    ['SSD', 'USB'],
    'Boot installer',
    Monitor,
  ],
  [
    'Where do you want to install?',
    'Partition table',
    'scheme',
    'GPT',
    ['GPT', 'MBR'],
    'Create partition',
    HardDrive,
  ],
  [
    'Format the system volume',
    'Filesystem',
    'format',
    'NTFS',
    ['NTFS', 'ext4'],
    'Format disk',
    HardDrive,
  ],
  ['Who will use this computer?', 'Local account', 'name', '', null, 'Finish installation', UserRound],
]
export function Setup() {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    i = w.install.step
  const s = w.install,
    disk = s.disks?.[s.selected]
  const [size, resize] = useState(128),
    [scheme, layout] = useState(s.scheme),
    [deleting, ask] = useState(false)
  useEffect(() => {
    if (i !== 4 || s.progress === undefined || s.progress >= 100) return
    const t = setTimeout(() => dispatch('install', { op: 'copy' }), 190)
    return () => clearTimeout(t)
  }, [i, s.progress, dispatch])
  const [title, label, key, value, choices, submit, I] = steps[i]
  if (i === 4 && s.progress < 100)
    return (
      <div className="bootwizard">
        <div className="dialogtitle">{s.os} Setup</div>
        <section>
          <h2>Installing {s.os}</h2>
          <progress max="100" value={s.progress} />
          <b>
            {s.progress < 50
              ? 'Copying system files'
              : s.progress < 80
                ? 'Installing features'
                : 'Preparing the first sign-in'}{' '}
            · {s.progress}%
          </b>
          <p>
            Disk {s.selected} · {disk.name} · {disk.parts[0].format} · {disk.parts[0].size} GB
          </p>
        </section>
      </div>
    )
  return (
    <div className={'bootwizard ' + (i === 1 ? 'bios' : '')}>
      <div className="dialogtitle">
        <I size={18} />
        {i === 1 ? 'UEFI Setup Utility · Boot' : w.install.os + ' Setup'}
      </div>
      <section>
        <h2>{title}</h2>
        {i === 0 && <p>Removable drive (E:)　·　16 GB available</p>}
        {i === 1 && <p>USB mass storage device　·　{w.install.os} installation media</p>}
        {i === 2 && disk && (
          <>
            <div className="setupdisks">
              {s.disks.map((drive, index) => (
                <button
                  key={index}
                  className={s.selected === index ? 'chosen' : ''}
                  onClick={() => dispatch('install', { op: 'selectDisk', index })}
                >
                  <HardDrive size={19} /> Disk {index} · {drive.name}
                  <span>{drive.capacity} GB unallocated</span>
                </button>
              ))}
            </div>
            <div className="formgrid">
              <label className="field">
                Partition table
                <select value={scheme} onChange={(e) => layout(e.target.value)}>
                  <option>GPT</option>
                  <option>MBR</option>
                </select>
              </label>
              <label className="field">
                Size (GB)
                <input type="number" value={size} onChange={(e) => resize(+e.target.value)} />
              </label>
              <button className="ok" onClick={() => dispatch('install', { scheme, size })}>
                Create partition
              </button>
            </div>
          </>
        )}
        {i === 3 && disk && (
          <>
            <div className="driveinfo">
              <HardDrive /> Disk {s.selected} · {disk.scheme} · Partition 1 · {disk.parts[0].size} GB
            </div>
            {deleting ? (
              <div>
                Delete this virtual partition?{' '}
                <button
                  onClick={() => {
                    ask(false)
                    dispatch('install', { op: 'deletePartition' })
                  }}
                >
                  Confirm deletion
                </button>{' '}
                <button onClick={() => ask(false)}>Cancel</button>
              </div>
            ) : (
              <button onClick={() => ask(true)}>Delete partition</button>
            )}
          </>
        )}
        {i === 4 && (
          <p>
            Choose a local username. Completing setup replaces the simulated PC01 system volume and
            applications in this training environment.
          </p>
        )}
        {!(i === 2 && disk) && !deleting && (
          <Form type="install" key={i} fields={[[key, label, value, choices]]} submit={submit} />
        )}
      </section>
      <footer>
        {steps.map(([name], n) => (
          <span key={name} className={n <= i ? 'complete' : ''}>
            {n < i ? <Check size={15} /> : n + 1}
          </span>
        ))}
      </footer>
    </div>
  )
}
