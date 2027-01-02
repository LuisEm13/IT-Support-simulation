export const printerDefaults = {
  ac: true,
  on: true,
  cable: true,
  paper: 25,
  toner: 100,
  open: false,
  printed: 0,
}
export const printerOf = (w) => w.printer || printerDefaults
export function printerStatus(w) {
  const p = printerOf(w)
  if (!p.ac) return 'No power'
  if (p.due) return 'Initializing'
  if (!p.on) return 'Powered off'
  if (!p.cable) return 'Network disconnected'
  if (p.open) return 'Close paper tray'
  if (!p.paper) return 'Load paper'
  if (!p.toner) return 'Replace toner'
  if (p.paused) return 'Printing paused'
  return 'Ready'
}
export function printerControl(w, op, fail) {
  const p = (w.printer ??= { ...printerDefaults })
  if (op === 'ac') {
    p.ac = !p.ac
    if (!p.ac) {
      p.bootId = (p.bootId || 0) + 1
      p.on = false
      delete p.due
    }
  } else if (op === 'power') {
    if (!p.ac) return fail('Connect the printer power lead.')
    if (p.on || p.due) {
      p.bootId = (p.bootId || 0) + 1
      p.on = false
      delete p.due
    } else p.due = Date.now() + 1400
  } else if (op === 'cable') p.cable = !p.cable
  else if (op === 'tray') p.open = !p.open
  else if (op === 'paper' && p.open) p.paper = 100
  else if (op === 'toner' && p.open) p.toner = 100
  else if (op === 'lcd' && p.on) {
    p.page = p.page ? 0 : 1
    if (w.ticket === 'printer') w.evidence.printerPanel = true
  } else return fail('Check the printer supply, display and tray position.')
  return ''
}
export function installer(d, p, fail) {
  if (!d.on || !d.os) return fail('Windows is offline.')
  if (p.op === 'cancel') {
    delete d.installer
    return ''
  }
  if (p.op === 'launch' && !d.apps.includes('PDF Reader')) {
    d.installer = { stage: 'welcome' }
    return ''
  }
  const wizard = d.installer
  if (!wizard) return fail('Launch PDF Reader Setup first.')
  if (p.op === 'next' && wizard.stage === 'welcome') wizard.stage = 'options'
  else if (
    p.op === 'review' &&
    wizard.stage === 'options' &&
    ['Current user', 'All users'].includes(p.scope)
  ) {
    wizard.scope = p.scope
    wizard.stage = 'confirm'
  } else if (p.op === 'install' && wizard.stage === 'confirm') {
    if (p.restricted && wizard.scope === 'All users')
      return fail('Administrator approval required for all users. Choose Current user.')
    wizard.stage = 'installing'
    wizard.due = Date.now() + 1100
  } else if (p.op === 'finish' && wizard.stage === 'complete') {
    d.reader = { scope: wizard.scope, account: d.login || d.account }
    d.apps.push('PDF Reader')
    delete d.installer
    return 'PDF Reader installed.'
  } else return fail('Complete the current setup page first.')
  return ''
}
