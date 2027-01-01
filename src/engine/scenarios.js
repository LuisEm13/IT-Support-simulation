import { tickets } from './catalog.js'

// Fictional employee observations only. Keep diagnoses, guides and assessments out of this catalog.
const people = {
  dns: [
    'Executive',
    'Marketing director',
    'basic',
    'rushed',
    'Company portal',
    'I first noticed it while preparing a demo.',
    'Nang maghanda ako para sa demo ko ito napansin.',
    'I need the portal for my demo.',
    'Kailangan ko ang portal para sa demo.',
  ],
  login: [
    'Anxious',
    'Payroll clerk',
    'basic',
    'worried',
    'Windows sign-in',
    'It started after I mistyped my password.',
    'Nagsimula ito matapos akong magkamali ng password.',
    'I can’t start my payroll work.',
    'Hindi ako makapagsimula sa payroll.',
  ],
  printer: [
    'Impatient',
    'Dispatch coordinator',
    'basic',
    'impatient',
    'Print queue',
    'The document has been waiting since this morning.',
    'Kaninang umaga pa nakapila ang dokumento.',
    'I need a paper copy for dispatch.',
    'Kailangan ko ang kopya para sa pagpapadala.',
  ],
  dhcp: [
    'Technically knowledgeable',
    'Sales analyst',
    'advanced',
    'focused',
    'Office network',
    'I lost the connection after restarting.',
    'Pagkatapos kong mag-restart, nawalan ako ng koneksyon.',
    'I need access to our sales tools.',
    'Kailangan ko ang mga gamit namin sa Sales.',
  ],
  cable: [
    'Confused',
    'Office assistant',
    'basic',
    'confused',
    'Ethernet',
    'It started when I moved desks.',
    'Nagsimula ito nang lumipat ako ng mesa.',
    'I need this workstation back online.',
    'Kailangan kong makakonekta ulit sa trabaho.',
  ],
  software: [
    'Friendly',
    'Accounts assistant',
    'basic',
    'calm',
    'PDF invoice',
    'I noticed it opening an invoice on this new PC.',
    'Napansin ko ito sa pagbukas ng invoice sa bagong PC.',
    'I have an invoice to check.',
    'May kailangan akong suriin na invoice.',
  ],
  windows: [
    'Cooperative',
    'HR specialist',
    'intermediate',
    'concerned',
    'Windows Update and payroll',
    'I noticed it after the reboot when payroll asked for an update.',
    'Pagkabukas ulit ng PC, humingi ng update ang payroll.',
    'Payroll requires this update.',
    'Kailangan ng payroll ang update na ito.',
  ],
  gateway: [
    'Frustrated',
    'Sales representative',
    'intermediate',
    'frustrated',
    'Web browser',
    'I noticed it when I tried opening an external site.',
    'Napansin ko nang magbukas ako ng website sa labas ng opisina.',
    'I need a website for a sales call.',
    'Kailangan ko ang website para sa tawag sa kliyente.',
  ],
  account: [
    'Busy employee',
    'Graphic designer',
    'basic',
    'rushed',
    'Team folder',
    'I noticed it while opening Team.',
    'Napansin ko ito nang buksan ko ang Team.',
    'I need the shared design files.',
    'Kailangan ko ang mga file ng disenyo.',
  ],
  threat: [
    'Non-technical',
    'HR assistant',
    'basic',
    'alarmed',
    'Security notification',
    'The alert appeared after I opened an email attachment.',
    'Lumabas ang babala pagkapindot ko sa kalakip ng email.',
    'I’m worried the attachment might harm our computers.',
    'Nag-aalala ako para sa mga computer namin.',
  ],
}
export function profileFor(id) {
  const [, name, department] = tickets[id]
  const [personality, role, level, mood, application] = people[id] || [
    'Cooperative',
    'Employee',
    'basic',
    'concerned',
    'Workstation',
  ]
  return { name, department, personality, role, level, mood, application }
}
export function scenarioFacts(id, local) {
  const person = people[id]
  return {
    when:
      person?.[local ? 6 : 5] ||
      (local ? 'Hindi ko matandaan kung kailan.' : 'I don’t remember the exact time.'),
    impact:
      person?.[local ? 8 : 7] || (local ? 'Kailangan ko ito sa trabaho.' : 'I need this for work.'),
  }
}
export const success = {
  dns: ['The portal opens now. I can start my demo.', 'Bumubukas na ang portal. Makakapag-demo na ako.'],
  login: ['I’m signed in to Windows now.', 'Nakapasok na ako sa Windows.'],
  printer: [
    'The test page printed and the queue is clear.',
    'Lumabas ang test page at wala nang nakapila.',
  ],
  dhcp: ['I’m back on the office network.', 'Nakakonekta na ulit ako sa opisina.'],
  cable: ['The link light is back and I’m connected.', 'May ilaw na at nakakonekta na ako.'],
  software: ['The invoice PDF opens now.', 'Nabubuksan ko na ang invoice na PDF.'],
  windows: [
    'The update finished. I can get back to payroll.',
    'Tapos na ang update. Makakabalik na ako sa payroll.',
  ],
  gateway: ['External websites load again.', 'Nakakapagbukas na ulit ako ng mga website.'],
  account: ['I can read the Team folder now.', 'Nababasa ko na ang laman ng Team folder.'],
  threat: [
    'The file is quarantined and I’m back on the network.',
    'Naka-quarantine na ang file at nakakonekta na ako.',
  ],
}
export const topicFor = {
  dns: 'dns',
  login: 'account',
  printer: 'printer',
  dhcp: 'ip',
  cable: 'ethernet',
  software: 'install',
  windows: 'update',
  gateway: 'internet',
  account: 'share',
  threat: 'mail',
}
