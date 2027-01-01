import React, { useState } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Clipboard,
  Copy,
  Pencil,
  Trash2,
  FolderPlus,
  FilePlus,
  Info,
  HardDrive,
  Home,
  Search,
  File,
  Network,
} from 'lucide-react'
import { Dialog, Glyph, Grid, Popup, point } from './Chrome'
import { useLab } from '../ui'
import { fileSystem, key, folders } from '../engine/system'
import { access, sharedFiles } from '../engine/network'
function NetworkFiles({ w, d }) {
  const { dispatch } = useLab()
  const [selected, choose] = useState(''),
    [draft, edit] = useState(null)
  const rows = sharedFiles(w, d),
    file = rows.find((f) => f.name === selected) || rows[0]
  return (
    <>
      <h3>
        {w.share.name} · {w.share.modify ? 'Modify' : 'Read'} permission for {w.share.group}
      </h3>
      {rows.map((f) => (
        <button
          key={f.name}
          className={file === f ? 'sel' : ''}
          onClick={() => {
            choose(f.name)
            edit(null)
          }}
        >
          {f.name}
        </button>
      ))}
      {!file ? (
        <p>No files available.</p>
      ) : (
        <>
          <b>{file.name}</b>
          <textarea
            aria-label="Shared document"
            value={draft ?? file.text ?? ''}
            onChange={(e) => edit(e.target.value)}
            readOnly={!w.share.modify || file.readOnly}
          />
          {w.share.modify && (
            <button
              disabled={draft === null || file.readOnly}
              onClick={() => {
                if (dispatch('sharedWrite', { name: file.name, text: draft })) edit(null)
              }}
            >
              Save shared file
            </button>
          )}
        </>
      )}
    </>
  )
}
export function Explorer({ initial, open }) {
  const {
      session: { w },
      dispatch,
    } = useLab(),
    d = w.nodes[w.device],
    files = fileSystem(d)
  const [path, go] = useState(initial === 'File Explorer' ? 'Quick access' : initial),
    [history, back] = useState([]),
    [selected, pick] = useState(''),
    [copied, copy] = useState(''),
    [dialog, ask] = useState(''),
    [menu, show] = useState(null),
    [q, filter] = useState('')
  const bin = path === 'Recycle Bin',
    quick = path === 'Quick access',
    root = path === 'This PC',
    folder = files.find((f) => key(f) === path),
    share = w.share
  const rows = (
    bin
      ? (d.bin || []).map((group) => group[0])
      : files.filter((f) =>
          quick ? folders.slice(0, 3).includes(f.name) || f.name === 'Invoice.pdf' : f.parent === path,
        )
  ).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()))
  const item = rows.find((f) => key(f) === selected),
    writable = folder?.folder && !folder.readOnly
  function navigate(next, prev = false) {
    const node = files.find((f) => key(f) === next)
    if (node?.owner && node.owner !== (d.login || d.account)) {
      ask('Access denied')
      return
    }
    back(prev ? history.slice(0, -1) : [...history, path])
    go(next)
    pick('')
    filter('')
  }
  function run(f) {
    if (!f) return
    if (bin) {
      dispatch('restoreFile', { i: d.bin.findIndex((group) => group[0] === f) })
      return
    }
    if (f.folder) navigate(key(f))
    else if (f.owner && f.owner !== (d.login || d.account)) ask('Access denied')
    else if (f.name === 'Invoice.pdf') dispatch('pdf')
    else ask('Edit document')
  }
  const action = (op, p = {}) => dispatch('file', { op, path: selected, dest: path, ...p })
  const tools = [
    ['New folder', writable && (() => ask('New folder')), FolderPlus],
    ['New file', writable && (() => ask('New file')), FilePlus],
    ['Copy', item && (() => copy(selected)), Copy],
    ['Paste', copied && writable && (() => action('paste', { path: copied })), Clipboard],
    ['Rename', item && (() => ask('Rename')), Pencil],
    ['Delete', item && (() => ask('Delete')), Trash2],
    ['Properties', item && (() => ask('Properties')), Info],
  ]
  const act = {
    Delete: () => action('remove'),
    Rename: (v) => action('rename', v),
    'New folder': (v) => action('new', { ...v, folder: true }),
    'New file': (v) => action('new', v),
    Properties: item?.parent !== 'This PC' ? (v) => action('permissions', v) : null,
    'Edit document': (v) => action('write', v),
    'Empty Recycle Bin': () => dispatch('emptyBin'),
  }
  const which = {
    Rename: [['name', 'File name', item?.name]],
    'New folder': [['name', 'Name', 'New folder']],
    'New file': [['name', 'Name', 'New Text Document.txt']],
    Properties:
      item?.parent === 'This PC'
        ? []
        : [
            ['private', 'Restrict access to ' + (d.login || d.account), !!item?.owner],
            ['readOnly', 'Read-only', !!item?.readOnly],
          ],
    'Edit document': [['text', 'Contents', item?.text || '']],
  }
  const context = (e, f) => {
    pick(f ? key(f) : '')
    show(e)
  }
  if (d.shutdown)
    return (
      <div className="appsheet">
        <p>Windows Explorer is stopped.</p>
        <button onClick={() => open('Task Manager')}>Open Task Manager</button>
      </div>
    )
  return (
    <div
      className="explorer"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target.closest('input,form')) return
        const index = e.ctrlKey ? { c: 2, v: 3 }[e.key] : { F2: 4, Delete: 5 }[e.key]
        if (tools[index]?.[1]) {
          e.preventDefault()
          tools[index][1]()
        }
      }}
    >
      <div className="explorerbar">
        <button title="Back" disabled={!history.length} onClick={() => navigate(history.at(-1), true)}>
          <ArrowLeft />
        </button>
        <button title="Up" disabled={!folder} onClick={() => navigate(folder.parent)}>
          <ArrowUp />
        </button>
        <span>
          <Glyph name="Folder" size={17} />
          <ChevronRight size={14} />
          {path.replaceAll('/', '  ›  ')}
        </span>
        <input
          aria-label="Search folder"
          placeholder={'Search ' + path.split('/').at(-1)}
          value={q}
          onChange={(e) => filter(e.target.value)}
        />
      </div>
      <div className="explorertools">
        {bin ? (
          <button onClick={() => ask('Empty Recycle Bin')}>Empty Recycle Bin</button>
        ) : (
          tools.map(([label, fn, I]) => (
            <button key={label} title={label} disabled={!fn} onClick={fn || undefined}>
              <I />
              {label}
            </button>
          ))
        )}
      </div>
      <div className="split">
        <aside>
          {[
            'Quick access',
            'Desktop',
            'Downloads',
            'Documents',
            'This PC',
            ...folders.slice(3, d.disks ? 4 : 5),
            'Recycle Bin',
          ].map((n) => (
            <button key={n} className={n === path ? 'sel' : ''} onClick={() => navigate(n)}>
              {n === 'Quick access' ? (
                <Home size={16} />
              ) : n.startsWith('Local Disk') ? (
                <HardDrive size={16} />
              ) : (
                <Glyph name={['Recycle Bin', 'This PC'].includes(n) ? n : 'Folder'} size={17} />
              )}
              {n}
            </button>
          ))}
          {share.name && (
            <button
              onClick={() => {
                if (dispatch('read')) navigate('Network')
              }}
            >
              <Network size={17} />
              {w.nodes.DC01.host + ' / ' + share.name}
            </button>
          )}
        </aside>
        <section
          onContextMenu={(e) => {
            if (!e.target.closest('tr')) context(point(e))
          }}
        >
          {path === 'Network' ? (
            <div className="appsheet">
              {access(w, d) ? <NetworkFiles w={w} d={d} /> : <p>Access is denied.</p>}
            </div>
          ) : (
            <>
              {root && (
                <div className="drives">
                  {folders.slice(3, d.disks ? 4 : 5).map((n, i) => (
                    <button key={n} onClick={() => navigate(n)}>
                      <HardDrive size={25} />
                      <span>
                        {n}
                        <progress value={i ? 12 : 28} max={i ? 256 - d.volume : d.volume} />
                        {Math.max(0, i ? 244 - d.volume : d.volume - 28)} GB free
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <Grid
                head={['Name', 'Type', 'Attributes']}
                rows={rows.map((f) => [
                  <span className="inline-flex items-center gap-2">
                    <Glyph name={f.folder ? 'Folder' : 'File'} size={18} />
                    {f.name}
                  </span>,
                  f.folder ? 'File folder' : f.name.split('.').at(-1).toUpperCase() + ' File',
                  f.owner ? 'Private' : f.readOnly ? 'Read-only' : '',
                ])}
                selected={rows.indexOf(item)}
                select={(i) => pick(key(rows[i]))}
                activate={(i) => run(rows[i])}
                context={(at, i) => context(at, rows[i])}
              />
              {item && (
                <button className="openitem" onClick={() => run(item)}>
                  {bin ? 'Restore' : 'Open'} {item.name}
                </button>
              )}
            </>
          )}
        </section>
      </div>
      <footer>
        {rows.length} items {item && ' • 1 item selected'}{' '}
        {copied && ' • Copied ' + copied.split('/').at(-1)}
      </footer>
      {menu && (
        <Popup
          at={menu}
          onClose={() => show(null)}
          items={
            bin
              ? [
                  [
                    item ? 'Restore' : 'Empty Recycle Bin',
                    () => (item ? run(item) : ask('Empty Recycle Bin')),
                  ],
                ]
              : [item && ['Open', () => run(item)], ...tools]
          }
        />
      )}
      {dialog && (
        <Dialog title={dialog} fields={which[dialog]} save={act[dialog]} cancel={() => ask('')}>
          {dialog === 'Delete' ? (
            'Move ' + item?.name + ' to the Recycle Bin?'
          ) : dialog === 'Empty Recycle Bin' ? (
            'Permanently delete all recycled items on this simulated computer?'
          ) : dialog === 'Access denied' ? (
            'You do not have permission to access this folder.'
          ) : dialog === 'Properties' ? (
            <>
              <b>{item?.name}</b>
              <p>Location · {item?.parent}</p>
              <p>Security · {item?.owner || 'Everyone'}</p>
            </>
          ) : null}
        </Dialog>
      )}
    </div>
  )
}
