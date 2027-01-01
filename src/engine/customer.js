import { tickets } from './catalog.js'
const reply = {
  dns: [
    'Thanks! The portal is back. I can get on with my demo.',
    'Still getting a name error in my browser. The demo starts soon.',
  ],
  login: ['I’m signed in now. Payroll opens normally.', 'Windows still won’t sign me in to the domain.'],
  printer: [
    'The test page came out and the queue looks clear.',
    'No luck. I’m still waiting by the printer.',
  ],
  dhcp: [
    'My PC has an office address now. I’m back online.',
    'The adapter still doesn’t seem to have a working lease.',
  ],
  cable: [
    'The link light is back and my workstation is connected.',
    'The desk connection still looks dead.',
  ],
  software: ['Yes, the PDF opens! I can check the totals now.', 'Still no way to open this invoice.'],
  windows: [
    'Payroll is happy with the new update. Thank you.',
    'It still says my computer is missing the required update.',
  ],
  gateway: [
    'I can reach the website again. I’ll let Sales know.',
    'Just tried the site again. It timed out.',
  ],
  account: [
    'I can read the Team folder now. Much appreciated.',
    'I still get access denied when I try to read Team.',
  ],
  threat: [
    'The file is gone and I’m reconnected. Thanks for the quick response.',
    'I still need you to check the security alert and reconnect me.',
  ],
}
export function respond(w, message, working) {
  const t = tickets[w.ticket],
    s = w.support
  const question = message.trim()
  if (!question) return
  const verify =
    /test|again|try|confirm|working|fixed|verify|resolved|subukan|ulit|gumagana|okay na/i.test(question)
  const scope = /urgent|impact|affect|anyone|others|blocking|lahat|apektado/i.test(question)
  const ask =
    /what|when|how|which|error|detail|happen|see|describe|changed|since|symptom|issue|problem|ano|kailan|paano|lumalabas/i.test(
      question,
    )
  const place = /computer|device|workstation|hostname|machine|asset|pc name/i.test(question)
  let text
  if (verify && !scope) {
    s.confirmed = !!working
    text = reply[w.ticket][working ? 0 : 1]
  } else if (scope) {
    w.evidence.scope = true
    text = 'It’s blocking my work in ' + t[2] + '. So far it seems to be just me.'
  } else if (place) {
    text = 'I’m at ' + w.nodes.PC01.host + ' in ' + t[2] + '.'
  } else if (ask) {
    w.evidence.asked = true
    text = t[8]
  } else if (/update|progress|check in/i.test(question))
    text = working
      ? 'Looks better on my side. Do you want me to try again?'
      : 'I’m still waiting. Let me know when I should retry.'
  else if (/thank|salamat|appreciate/i.test(question))
    text = s.confirmed
      ? 'Thanks for getting me back to work.'
      : 'Thanks. Please let me know when it’s ready.'
  else
    text = s.chat.length
      ? 'Could you ask about the error or what’s affected?'
      : 'Hi, I’m ' + t[1].split(' ')[0] + '. ' + t[6]
  s.chat.push([question, text])
}
