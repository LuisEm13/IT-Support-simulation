import React, { useEffect, useState } from 'react'
import { db } from './cloud'
import { useLab, Button } from './ui'
import { sessionId } from './checkpoint'

const extensions = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
  'text/plain': 'txt',
  'application/pdf': 'pdf',
}
async function put(bucket, folder, file, avatar) {
  if (
    !file ||
    !extensions[file.type] ||
    file.size > (avatar ? 2 : 5) * 1024 * 1024 ||
    (avatar ? !file.type.startsWith('image/') : file.type === 'image/webp')
  )
    throw Error('Choose a supported file within the size limit.')
  const path = folder + '/' + crypto.randomUUID() + '.' + extensions[file.type]
  const { error } = await db.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw Error('Upload failed. Check the file type and your connection.')
  return path
}
export function Avatar() {
  const { data, user, update } = useLab()
  const [src, show] = useState(''),
    [message, notify] = useState('')
  useEffect(() => {
    if (!data.avatar) return
    let url,
      ready = true
    db.storage
      .from('profile-avatars')
      .download(data.avatar)
      .then(({ data, error }) => {
        if (!ready) return
        if (error) return notify('Unable to load profile photo.')
        url = URL.createObjectURL(data)
        show(url)
      })
    return () => {
      ready = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [data.avatar])
  return (
    <div className="stack">
      {src && (
        <img
          src={src}
          alt="Profile photo"
          width="72"
          height="72"
          className="rounded-full object-cover aspect-square"
        />
      )}
      <label>
        Profile photo · PNG, JPEG or WebP, up to 2 MB
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-label="Profile photo"
          onChange={async (e) => {
            const file = e.target.files[0]
            if (!file) return
            notify('Uploading…')
            try {
              const path = await put('profile-avatars', user.id, file, true)
              update((next) => {
                next.avatar = path
              })
              notify('Photo uploaded')
            } catch (err) {
              notify(err.message)
            }
          }}
        />
      </label>
      <small role="status">{message}</small>
    </div>
  )
}
export function Attachments() {
  const { session, user, flush } = useLab(),
    sid = sessionId(session),
    bucket = db.storage.from('lab-attachments')
  const [files, set] = useState([]),
    [message, notify] = useState('Loading attachments…')
  useEffect(() => {
    let active = true
    db.from('ticket_attachments')
      .select('path,filename')
      .eq('user_id', user.id)
      .eq('session_id', sid)
      .then(({ data, error }) => {
        if (!active) return
        if (error) return notify('Attachments unavailable.')
        set(data)
        notify('')
      })
    return () => {
      active = false
    }
  }, [sid, user.id])
  async function upload(e) {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    notify('Uploading…')
    try {
      if (!(await flush())) throw Error('Sync the ticket before attaching a file.')
      const path = await put('lab-attachments', user.id + '/' + sid, file, false)
      const row = { user_id: user.id, session_id: sid, path, filename: file.name.slice(0, 200) }
      const { error } = await db.from('ticket_attachments').insert(row)
      if (error) {
        await bucket.remove([path])
        throw Error('Attachment record could not be saved.')
      }
      set((prev) => [...prev, row])
      notify('Attachment saved')
    } catch (err) {
      notify(err.message)
    }
  }
  async function download(f) {
    const { data, error } = await bucket.download(f.path)
    if (error) return notify('Attachment unavailable.')
    const a = document.createElement('a')
    a.download = f.filename
    a.href = URL.createObjectURL(data)
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 6000)
  }
  return (
    <div>
      {!session.w.support.closed && (
        <label>
          Private attachment · PNG, JPEG, PDF or text, up to 5 MB
          <input
            type="file"
            aria-label="Ticket attachment"
            accept="image/png,image/jpeg,text/plain,application/pdf"
            onChange={upload}
          />
        </label>
      )}
      {files.map((f) => (
        <Button key={f.path} kind="light" onClick={() => download(f)}>
          {f.filename}
        </Button>
      ))}
      <small role="status">{message || (!files.length ? 'No attachments yet.' : '')}</small>
    </div>
  )
}
