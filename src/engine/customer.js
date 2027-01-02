import { printerStatus } from './peripherals.js'
import { tickets } from './catalog.js'
import { probe, linked, SITE, internet, reachable, access, domainOK } from './network.js'
import { interpret, normalize } from './intent.js'
import { profileFor, scenarioFacts, success, topicFor } from './scenarios.js'
import { sla } from './desk.js'
export { profileFor }

const attempts = {
  restart: ['The PC restarted.', 'Nag-restart ang PC.'],
  shutdown: ['The PC shut down.', 'Namatay ang PC.'],
  update: ['We tried to install updates.', 'Sinubukan naming mag-install ng updates.'],
  print: ['We tried printing a test page.', 'Sinubukan naming mag-print ng test page.'],
  app: ['We tried installing PDF Reader.', 'Sinubukan naming mag-install ng PDF Reader.'],
  pdf: ['We tried opening the invoice.', 'Sinubukan naming buksan ang invoice.'],
  browse: ['We tried opening a website.', 'Sinubukan naming magbukas ng website.'],
  login: ['We tried signing in.', 'Sinubukan naming mag-sign in.'],
  quarantine: ['We tried to quarantine the file.', 'Sinubukan naming i-quarantine ang file.'],
  adapter: ['The network connection was checked.', 'Sinuri ang koneksyon sa network.'],
  scan: ['We tried a security scan.', 'Sinubukan naming mag-scan ng computer.'],
}

// Expose only observations an employee could report. Never copy the world, event log or technician notes.
export function observations(w, working, language) {
  const id = w.ticket,
    s = w.support,
    d = w.nodes.PC01,
    dc = w.nodes.DC01
  const local = language !== 'English'
  const say = (en, fil, mixed = fil) => (local ? (language === 'Taglish' ? mixed : fil) : en)
  const connected = linked(w, d),
    route = probe(w, d, SITE)
  const browsing = connected && route.ok && route.ip === internet
  const online = connected && probe(w, d, internet).ok
  const directory = domainOK(w, d)
  const mia = w.users.find((u) => u.name === 'mia')
  const facts = scenarioFacts(id, local)
  const browserPage = d.browser?.pages[d.browser.index]
  const offline = say(
    'The computer is off. I can’t check that yet.',
    'Patay ang computer. Hindi ko pa masuri.',
  )
  const restarted = s.restarts || id === 'windows' || id === 'dhcp'
  const state = {
    ...facts,
    internet: !connected
      ? say(
          'No, the network icon shows disconnected.',
          'Hindi, walang koneksyon ang nakalagay.',
          'Disconnected ang network ko ngayon.',
        )
      : browsing
        ? say(
            'Yes, I can browse websites on this computer.',
            'Oo, nakakapagbukas ako ng mga website.',
            'Yes, gumagana ang internet. Nakakapag-browse ako.',
          )
        : online
          ? say(
              'The connection is up, but websites won’t open by name.',
              'May koneksyon pero hindi mabuksan ang mga website gamit ang pangalan.',
              'Connected, pero ayaw mag-load ng sites by name.',
            )
          : say(
              'No, external sites time out on this PC.',
              'Hindi bumubukas ang mga website sa PC na ito.',
              'Hindi, nagti-time out ang mga website.',
            ),
    wifi: say(
      'I’m using the wired connection, not Wi-Fi.',
      'Kable ang gamit ko sa halip na Wi-Fi.',
      'Naka-Ethernet ako, hindi Wi-Fi.',
    ),
    ethernet: connected
      ? say(
          'The Ethernet link light is on.',
          'Naka-ilaw ang koneksyon ng kable.',
          'May ilaw ang Ethernet port.',
        )
      : say(
          'The Ethernet connection shows as disconnected.',
          'Walang koneksyon ang kable ngayon.',
          'Disconnected ang Ethernet.',
        ),
    ip: say('The IPv4 address shown is ', 'Ang nakasulat na IPv4 address ay ') + d.ip + '.',
    dns: !connected
      ? say('It says I’m disconnected.', 'Wala raw akong koneksyon.')
      : browsing
        ? say('The portal opens by name.', 'Nabubuksan ko ang portal sa pangalan nito.')
        : !route.ip
          ? say(
              'The browser can’t find portal.example.com.',
              'Hindi makita ng browser ang portal.example.com.',
            )
          : say(
              'The address is recognized but the page doesn’t load.',
              'Nakikilala ang address pero hindi bumubukas ang pahina.',
            ),
    restart: restarted
      ? say(
          'Yes, the computer has already restarted.',
          'Oo, pinatay at binuksan na ulit ang computer.',
          'Oo, nag-restart na ang PC.',
        )
      : say(
          'I haven’t restarted it since I noticed this.',
          'Hindi ko pa ito pinapatay at binubuksan muli.',
          'Hindi pa ako nag-restart.',
        ),
    code:
      browserPage?.reason && ['dns', 'gateway'].includes(id) && browserPage.host === SITE && !browsing
        ? say('The last browser error was ', 'Ang huling error sa browser ay ') +
          browserPage.reason +
          '.'
        : say('I don’t see a numbered error code.', 'Wala akong nakikitang numero ng error.'),
    application: say('The affected task is ', 'Ang apektado ay ') + s.customer.application + '.',
    installation: d.apps.includes('PDF Reader')
      ? say('PDF Reader is installed.', 'Naka-install ang PDF Reader.')
      : say(
          'I don’t remember installing any new software.',
          'Wala akong maalalang bagong programang na-install.',
        ),
    update: d.pendingRestart
      ? say('Windows is asking for a restart.', 'Kailangan daw buksan muli ang computer.')
      : d.updates
        ? say('Windows shows the updates as installed.', 'Naka-install na ang updates.')
        : !d.updater
          ? say(
              'Windows Update won’t start.',
              'Ayaw magsimula ng Windows Update.',
              'Ayaw mag-start ng Windows Update.',
            )
          : !browsing
            ? say('I can’t reach the update site.', 'Hindi ko maabot ang update site.')
            : say('The update is still pending.', 'Naghihintay pa rin ang update.'),
    crash: d.shutdown
      ? say('The desktop stopped responding.', 'Hindi tumutugon ang desktop.')
      : say('I haven’t seen an app crash.', 'Wala pa akong nakitang kusang nagsarang programa.'),
    install: d.apps.includes('PDF Reader')
      ? w.evidence.pdf
        ? say('The invoice opened in PDF Reader.', 'Nabuksan ang invoice sa PDF Reader.')
        : say(
            'I see PDF Reader installed. I haven’t seen the invoice open yet.',
            'May PDF Reader na pero hindi ko pa nakitang bukas ang invoice.',
          )
      : say(
          'I can’t find a PDF reader in my apps.',
          'Wala akong makitang pambukas ng PDF sa mga programa ko.',
        ),
    printer:
      printerStatus(w) !== 'Ready'
        ? say(
            'The printer shows ' + printerStatus(w) + '.',
            'Nakalagay sa printer ang ' + printerStatus(w) + '.',
          )
        : !reachable(w, d, dc)
          ? say('I can’t reach the office printer.', 'Hindi maabot ang printer sa opisina.')
          : d.queue
            ? say(
                'My print jobs are still waiting in the queue.',
                'Nakapila pa rin ang mga ipinapa-print ko.',
              )
            : w.evidence.print
              ? say('The test page came out.', 'Lumabas ang test page.')
              : say(
                  'The queue is empty. I haven’t seen a test page.',
                  'Walang nakapila. Wala pa akong nakitang test page.',
                ),
    account: !directory
      ? say('Windows can’t reach the domain.', 'Hindi maabot ng Windows ang domain.')
      : mia?.locked
        ? say('Windows says the account is locked.', 'Sabi ng Windows, naka-lock ang account.')
        : mia?.disabled
          ? say('Windows says the account is disabled.', 'Hindi raw aktibo ang account.')
          : d.login
            ? say('I’m signed in to Windows.', 'Nakapasok na ako sa Windows.')
            : say('I’m at the sign-in screen.', 'Nasa pahina ako ng pagpasok sa Windows.'),
    share: !d.login
      ? say('I’m not signed in to the share.', 'Hindi pa ako nakapasok sa shared folder.')
      : access(w, d)
        ? say('I can access the shared folder.', 'Nabubuksan ko ang shared folder.')
        : say('The shared folder won’t open for me.', 'Hindi ko mabuksan ang shared folder.'),
    mail: d.infected
      ? say(
          'I opened an attachment and Windows showed a security alert.',
          'May babala mula sa Windows matapos kong buksan ang kalakip ng email.',
        )
      : d.quarantine
        ? say('Security shows the attachment is quarantined.', 'Naka-quarantine na ang kalakip.')
        : say('I haven’t checked email yet.', 'Hindi ko pa nasusuri ang email.'),
    vpn: say(
      'I haven’t tested a remote session or VPN.',
      'Hindi ko pa nasusubukan ang remote session o VPN.',
    ),
    office: say(
      'I haven’t tested Microsoft Office in this session.',
      'Hindi ko pa nasusubukan ang Microsoft Office ngayon.',
    ),
    performance: d.shutdown
      ? say('The desktop isn’t responding.', 'Hindi tumutugon ang desktop.')
      : say('I haven’t noticed a slowdown.', 'Wala akong napansing pagbagal.'),
    hardware: !d.driver
      ? say('The network adapter isn’t available.', 'Hindi magamit ang network adapter.')
      : say(
          'The computer is on and I can see the desktop.',
          'Bukas ang computer at may nakikita ako sa screen.',
        ),
    scope:
      say('I’m the only one I know of in ', 'Ako lang ang alam kong apektado sa ') +
      tickets[id][2] +
      '.',
    device: say('I’m using ', 'Gamit ko ang ') + d.host + ' (' + d.os + ').',
    greeting:
      say('Hi, this is ', 'Magandang araw, ako si ', 'Hi, ako si ') + tickets[id][1].split(' ')[0] + '.',
    empathy: say('Thanks for understanding.', 'Salamat sa pag-unawa.'),
    thanks: say('You’re welcome.', 'Walang anuman.'),
    instruction: say(
      'Can you walk me through that step?',
      'Pwede mo ba akong gabayan sa hakbang na iyon?',
    ),
    clarify: say('Which part would you like me to check?', 'Ano ang gusto mong tingnan ko?'),
  }
  if (d.hardware && d.on && d.os) {
    if (!d.hardware.ramGB || !d.hardware.gpu)
      state.hardware = say(
        'The power light is on, but the screen stays blank.',
        'Bukas ang power light pero walang display.',
      )
    else if (!connected)
      state.hardware = say(
        'The desktop loads. The network icon shows no connection.',
        'Bumubukas ang desktop. Walang koneksyon sa network icon.',
      )
    else if (d.driver)
      state.hardware = say(
        'The computer starts and I can see the desktop and network icon.',
        'Bumubukas ang computer at nakikita ko ang desktop at network icon.',
      )
  }
  if (!d.on || !d.os)
    for (const topic of [
      'internet',
      'ethernet',
      'ip',
      'dns',
      'update',
      'install',
      'installation',
      'code',
      'printer',
      'account',
      'share',
      'mail',
      'hardware',
      'performance',
      'crash',
      'device',
    ])
      state[topic] = offline
  if (id === 'dhcp' && !working && d.ip.startsWith('169.254'))
    state.ip += ' ' + say('The network says “No internet”.', 'Wala raw internet.')
  if (id === 'windows' && !working && !d.updater && d.on && d.os)
    state.update = say(
      'The update service did not start after reboot.',
      'Hindi nagsimula ang update pagkatapos kong buksan ulit ang computer.',
      'Hindi nag-start ang update service after reboot.',
    )
  state.services = state[id === 'printer' ? 'printer' : id === 'windows' ? 'update' : 'instruction']
  const recent = [...new Set((s.attempts || []).slice(-3))]
    .map((key) => attempts[key]?.[local ? 1 : 0])
    .filter(Boolean)
  state.history =
    recent.join(' ') ||
    (restarted
      ? state.restart
      : say('I haven’t tried a fix yet.', 'Wala pa akong nasusubukang paraan para maayos ito.'))
  if (s.attempts?.includes('app') && d.apps.includes('PDF Reader')) state.changes = state.install
  state.changes ??= ['cable', 'software', 'login', 'threat', 'windows', 'dhcp'].includes(id)
    ? facts.when
    : say('I don’t remember making any recent changes.', 'Wala akong maalalang binago kamakailan.')
  state.symptom = working
    ? success[id]?.[local ? 1 : 0] || say('That works now.', 'Gumagana na.')
    : state[topicFor[id]] || say(tickets[id][6], 'May problema pa rin sa trabaho ko.')
  if (id === 'windows' && !working) state.symptom = state.update
  if (id === 'threat' && d.quarantine && !connected) state.symptom = state.mail + ' ' + state.internet
  if (id === 'account' && !working && d.login && !access(w, d) && directory)
    state.symptom = say(
      'It says “Access denied” when I open Team.',
      '“Access denied” ang lumalabas sa Team.',
    )
  state.verify = state.symptom
  if (working) state.impact = say('I can get back to work now.', 'Makakabalik na ako sa trabaho.')
  return state
}

const relevant = {
  dns: ['internet', 'dns'],
  gateway: ['internet', 'ip', 'dns'],
  cable: ['internet', 'ethernet'],
  dhcp: ['ip', 'ethernet', 'internet'],
  account: ['share', 'account'],
  login: ['account'],
  threat: ['mail'],
  software: ['install', 'installation'],
  printer: ['printer', 'services'],
  windows: ['update', 'services'],
}
function moodFor(w, intent, working, repeated, now) {
  const s = w.support
  if (working) return 'relieved'
  if (intent.rude || repeated || w.errors.length >= 3) return 'frustrated'
  if (sla(w.ticket, s, s.created || now, now).late || now - s.assignedAt > 900000) return 'impatient'
  if (intent.empathy || intent.polite) return 'cooperative'
  return s.customer.mood
}
export function respond(w, message, working, options = {}) {
  const s = w.support,
    id = w.ticket,
    now = Date.now()
  const question = message.trim()
  if (!question || question.length > 600) return
  s.customer ??= profileFor(id)
  const previous = s.chat.at(-1)?.[2]
  const intent = interpret(question, previous)
  const { language, topics } = intent,
    tl = language !== 'English'
  const say = (a, b) => (tl ? b : a)
  const v = observations(w, working, language)
  const query = normalize(question)
  const same = s.chat.filter(
    ([q, , meta]) =>
      meta?.symptom === v.symptom &&
      meta?.attempts === v.history &&
      meta?.network === v.internet &&
      normalize(q) === query,
  )
  const repeated = same.length > 0 && !topics.includes('verify') && previous?.errors === w.errors.length
  const mood = moodFor(w, intent, working, repeated, now)
  const lines = []
  const restricted = intent.requestSecret || intent.rude
  const verifies =
    !restricted &&
    topics.includes('verify') &&
    !topics.some(
      (k) =>
        [
          'internet',
          'wifi',
          'ethernet',
          'install',
          'installation',
          'share',
          'mail',
          'printer',
          'vpn',
          'office',
          'update',
          'account',
          'dns',
          'services',
          'ip',
          'hardware',
          'performance',
          'restart',
        ].includes(k) && !relevant[id]?.includes(k),
    )
  if (!restricted) {
    if (
      topics.some((k) =>
        ['symptom', 'code', 'when', 'application', ...(relevant[id] || [])].includes(k),
      ) &&
      !topics.includes('verify')
    )
      w.evidence.asked = true
    if (topics.some((k) => k === 'scope' || k === 'impact')) w.evidence.scope = true
    if (verifies) s.confirmed = !!working
  }
  if (intent.requestSecret)
    lines.push(
      say(
        'I can describe what I see, but I can’t share confidential information.',
        'Masasabi ko ang nakikita ko pero hindi ako magbibigay ng pribadong impormasyon.',
      ),
    )
  else if (intent.rude)
    lines.push(
      say('Please keep this professional. I still need help.', 'Pakiusap, maayos sana tayong mag-usap.'),
    )
  else {
    if (intent.greeting && !topics.includes('greeting')) lines.push(v.greeting)
    if (intent.empathy && !topics.includes('empathy')) lines.push(v.empathy)
    if (repeated)
      lines.push(
        same.length % 2
          ? say('Same as before.', 'Ganoon pa rin.')
          : say('I’ve already checked that.', 'Nasuri ko na iyon.'),
      )
    else if (mood === 'impatient' && !intent.greeting)
      lines.push(say('I’m still waiting on this.', 'Naghihintay pa rin ako.'))
    else if (mood === 'frustrated' && w.errors.length > 0)
      lines.push(say('This is getting frustrating.', 'Medyo nakaka-frustrate na.'))
    else if (intent.jargon && s.customer.level === 'basic')
      lines.push(say('I’m not familiar with that term.', 'Hindi ako pamilyar sa tawag na iyan.'))
    else if (working && verifies) lines.push(say('Thanks!', 'Salamat!'))
    else if (intent.instruction && intent.polite && !intent.greeting)
      lines.push(say('Sure.', 'Sige po.'))
    for (const topic of topics) {
      if (topic === 'verify' && !verifies) continue
      if (topic === 'clarify') {
        lines.push(
          [
            v.clarify,
            v.symptom,
            say('Could you put that another way?', 'Puwede bang pakiulit sa ibang paraan?'),
          ][s.chat.length % 3],
        )
      } else lines.push(v[topic] || v.symptom)
    }
    if (topics.includes('restart') && !working && ['windows', 'dhcp'].includes(id)) lines.push(v.symptom)
    if (topics.includes('greeting') && !s.chat.length) {
      const voice = {
        Executive: v.impact,
        'Busy employee': v.impact,
        Anxious: v.impact,
        'Non-technical': v.impact,
        'Technically knowledgeable': v.ip,
        Friendly: say('Thanks for picking this up!', 'Salamat sa pagtulong!'),
        Cooperative: say('I can run through the steps with you.', 'Handa akong sumunod sa mga hakbang.'),
        Frustrated: say('This has been frustrating.', 'Nakakainis na rin ito.'),
        Confused: say('I’m not sure what to check.', 'Hindi ko alam kung ano ang susuriin.'),
        Impatient: v.impact,
      }[s.customer.personality]
      if (!working) lines.push(voice)
      lines.push(v.symptom)
    }
    if (topics.includes('history')) lines.push(v.symptom)
    if (intent.follow && previous?.topics?.join() === topics.join() && !repeated && !working)
      lines.push(v.symptom)
  }
  const response = [...new Set(lines)].filter(Boolean).join(' ') || v.symptom
  const meta = {
    ...intent,
    id: options.id || crypto.randomUUID(),
    time: now,
    mood,
    errors: w.errors.length,
    repeated,
    verified: !!(verifies && working),
    symptom: v.symptom,
    attempts: v.history,
    network: v.internet,
    source: 'Rules',
  }
  s.chat.push([question, response, meta])
  delete s.aiTurn
  if (options.ai && !restricted) {
    const history = s.chat.slice(-5, -1).map(([q, a, m]) => ({
      question: q.slice(0, 200),
      answer: a.slice(0, 250),
      topics: m?.topics || [],
    }))
    const summary = [...new Set(s.chat.slice(0, -5).flatMap((row) => row[2]?.topics || []))]
    const requested = topics.filter((k) => k !== 'verify' || verifies)
    const selected = requested.includes('clarify') ? Object.keys(v) : [...requested, 'symptom', 'impact']
    const facts = Object.fromEntries(selected.filter((k) => k in v).map((k) => [k, v[k]]))
    s.aiTurn = {
      id: meta.id,
      language,
      profile: s.customer,
      mood,
      incident: tickets[id][6],
      device: w.nodes.PC01.host,
      recentTurns: history,
      summary,
      question,
      topics: requested,
      facts,
      observed: {
        symptom: v.symptom,
        network: v.internet,
        attempts: v.history,
        availability: working ? 'verified available' : 'not confirmed',
        restartPending: !!w.nodes.PC01.pendingRestart,
      },
      suggested: response,
    }
  }
  return response
}
