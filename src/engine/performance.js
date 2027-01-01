import { deskGoals, sla, documented } from './desk.js'
import { tickets } from './catalog.js'

export function evaluateIncident(w, score) {
  const s = w.support
  const turns = s.chat.map((row) => row[2]).filter(Boolean)
  const repeated = turns.filter((t) => t.repeated).length
  const rude = turns.filter((t) => t.rude || t.requestSecret).length
  const goals = deskGoals(w)
  const late = sla(w.ticket, s, s.created || Date.now()).late
  const notes = s.resolution?.summary || s.resolutionNote || s.notes
  const verified =
    /verif|test|checked|confirm|opened|loaded|working|gumagana|sinubukan|nasuri|naberipika|nakapasok|naayos/i.test(
      notes,
    )
  const detailed =
    /repair|chang|correct|renew|restor|reconnect|reset|install|unlock|grant|restart|enable|quarant|added|configured|ayos|pinalitan|binago|nilagay|inayos|ibinalik/i.test(
      notes,
    )
  const count = (list) => Math.round((100 * list.filter(Boolean).length) / list.length)
  const clamp = (value) => Math.max(0, Math.min(100, value))
  const technical = count([goals[2][1], goals[3][1], goals[4][1], !w.errors.length])
  const communication = clamp(
    count([
      w.evidence.asked,
      turns.some((t) => t.polite),
      turns.some((t) => t.empathy),
      w.evidence.scope,
      s.confirmed,
    ]) -
      10 * repeated -
      20 * rude,
  )
  const troubleshooting = clamp(
    count([goals[0][1], goals[2][1], goals[3][1], goals[4][1], !late]) -
      Math.min(40, 4 * w.errors.length + repeated * 5),
  )
  const documentation = count([documented(notes), s.cause === tickets[w.ticket][7], verified, detailed])
  const satisfaction = clamp(
    Math.round(0.35 * communication + 0.45 * (s.confirmed && goals[4][1] ? 100 : 0) + (!late ? 20 : 0)) -
      rude * 15,
  )
  const recommendations = []
  if (!w.evidence.scope) recommendations.push('Ask who is affected and what work is blocked.')
  if (!turns.some((t) => t.empathy))
    recommendations.push('Acknowledge the customer’s concern before giving instructions.')
  if (repeated) recommendations.push('Review previous answers before repeating a question.')
  if (rude) recommendations.push('Keep requests professional and never ask for credentials.')
  if (!verified || !detailed) recommendations.push('Record the repair and how you verified it.')
  if (late) recommendations.push('Review SLA deadlines and escalation timing.')
  if (technical < 100)
    recommendations.push('Practise ' + tickets[w.ticket][5] + ' diagnosis and retesting.')
  return {
    score,
    technical,
    communication,
    troubleshooting,
    documentation,
    satisfaction,
    sla: late ? 'Breached' : s.closed ? 'Met' : 'Open',
    repeated,
    rude,
    recommendations,
    correct: goals.filter(([, done]) => done).map(([name]) => name),
    topics: [
      tickets[w.ticket][5],
      ...(communication < 100 ? ['Customer interviewing'] : []),
      ...(documentation < 100 ? ['Resolution notes'] : []),
      ...(late ? ['SLA management'] : []),
    ],
  }
}
