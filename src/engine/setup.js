export function disksFor(pc) {
  return pc.hardware?.storageGB === 3512
    ? [
        ['NVMe SSD', 1000],
        ['SATA SSD', 512],
        ['SATA HDD', 2000],
      ]
    : [
        ['System SSD', 256],
        ['Data HDD', 512],
      ]
}
export function install(w, p, fail) {
  const s = w.install,
    pc = w.nodes.PC01
  if (w.lab !== 'os' || w.device !== 'PC01' || pc.os)
    return fail('Setup requires a blank PC01 system drive.')
  if (s.step === 0) {
    if (!['Windows 11', 'Windows 10', 'Ubuntu'].includes(p.os))
      return fail('Select an installation image.')
    s.os = p.os
    s.media = { device: 'USB', image: p.os, bootable: true }
    s.disks = disksFor(pc).map(([name, capacity]) => ({ name, capacity, parts: [] }))
    s.selected = 0
    s.step = 1
    return 'Boot media prepared · ' + s.os
  }
  if (!s.disks) {
    // Earlier saved installers reserved half of the original SSD.
    s.selected = 0
    s.media = { device: 'USB', image: s.os, bootable: true }
    s.disks = [
      {
        name: 'System SSD',
        capacity: 256,
        parts:
          s.step >= 3
            ? [{ size: 128, format: s.step >= 4 ? (s.os === 'Ubuntu' ? 'ext4' : 'NTFS') : '' }]
            : [],
      },
    ]
    if (s.step >= 4) s.progress = 100
  }
  if (s.step === 1) {
    if (p.boot !== 'USB' || !s.media.bootable) return fail('Boot failed. No system disk.')
    s.boot = 'USB'
    s.step = 2
    return 'Booted from USB · ' + s.media.image
  }
  if (s.step === 2 || s.step === 3) {
    if (p.op === 'selectDisk' && s.step === 2) {
      if (!Number.isInteger(p.index) || !s.disks[p.index]) return fail('Select a drive.')
      s.selected = p.index
      return ''
    }
    const disk = s.disks[s.selected]
    if (p.op === 'deletePartition') {
      if (!disk.parts.length) return fail('No partition selected.')
      disk.parts = []
      s.step = 2
      return 'Partition deleted. Space is unallocated.'
    }
    if (s.step === 2) {
      if (!['GPT', 'MBR'].includes(p.scheme)) return fail('Select a valid partition table.')
      if (s.os === 'Windows 11' && p.scheme === 'MBR') return fail('Use GPT for this UEFI installation.')
      const size = p.size ?? 128
      if (!Number.isInteger(size) || size < 32 || size > disk.capacity)
        return fail('Partition must fit the selected disk and contain at least 32 GB.')
      disk.scheme = s.scheme = p.scheme
      disk.parts = [{ size, format: '' }]
      s.step = 3
      return 'Partition 1 created on disk ' + s.selected + '.'
    }
    if (p.format !== (s.os === 'Ubuntu' ? 'ext4' : 'NTFS')) return fail('Incompatible filesystem.')
    if (disk.parts[0].size < (s.os === 'Windows 11' ? 64 : 32))
      return fail('Insufficient system space. Delete the partition and allocate a larger volume.')
    disk.parts[0].format = p.format
    s.step = 4
    s.progress = w.version >= 2 ? 0 : 100
    return p.format + ' system partition formatted.'
  }
  if (s.step === 4) {
    if (p.op === 'copy') {
      if (s.progress >= 100) return ''
      s.progress = Math.min(100, (s.progress || 0) + 10)
      return s.progress === 100 ? 'System image applied. Initial account setup is ready.' : ''
    }
    if (s.progress !== 100) return fail('Wait for setup to finish copying the operating system.')
    if (typeof p.name !== 'string' || !/^[\w-][\w -]{0,30}$/.test(p.name))
      return fail('Enter a local username.')
    pc.account = p.name
    pc.os = s.os
    pc.domain = ''
    pc.diskIndex = s.selected
    pc.disks = structuredClone(s.disks)
    pc.volume = pc.disks[pc.diskIndex].parts[0].size
    s.boot = 'Disk ' + s.selected
    s.step = 5
    return pc.os + ' started from ' + s.boot + ' as ' + pc.account + '.'
  }
  return fail('Setup has already finished.')
}
export function volumes(d) {
  const disk = d.disks?.[d.diskIndex]
  if (!disk)
    return [
      ['C:', 'GPT', d.volume + ' GB', 'Healthy'],
      ['D:', 'GPT', Math.max(0, 256 - d.volume) + ' GB', 'Healthy'],
    ]
  return d.disks.flatMap((drive, i) => {
    const rows = drive.parts.map((p, j) => [
      'Disk ' + i + ' · ' + (i === d.diskIndex ? 'C:' : 'Partition ' + (j + 1)),
      drive.scheme,
      p.size + ' GB',
      p.format || 'RAW',
    ])
    const unused = drive.capacity - drive.parts.reduce((n, p) => n + p.size, 0)
    if (unused) rows.push(['Disk ' + i + ' · ' + drive.name, '—', unused + ' GB', 'Unallocated'])
    return rows
  })
}
