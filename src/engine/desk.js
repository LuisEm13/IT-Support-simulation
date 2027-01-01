import { tickets } from './catalog.js'
export const targets = { Critical: 1, High: 4, Medium: 8, Low: 24 }
export function sla(id, s, opened, now = Date.now()) {
  const hours = targets[s?.triage || tickets[id][3]]
  const deadline = (s?.created || opened) + hours * 3600000
  const gap = deadline - (s?.closedAt || now)
  const minutes = Math.ceil(Math.abs(gap) / 60000)
  return {
    deadline,
    late: gap < 0,
    label: s?.closed
      ? s.closedAt
        ? gap < 0
          ? 'Breached'
          : 'Met'
        : 'Closed'
      : Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm ' + (gap < 0 ? 'overdue' : 'remaining'),
  }
}
