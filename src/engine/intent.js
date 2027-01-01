// Named topics are evidence, independent of wording or the AI provider.
const patterns = {
  internet:
    /\b(internet|net|inet|connected|connect|connection|connectivity|online|offline|network|browse|browsing|websites?|sites?|nakakabrowse|nakakapagbrowse|nakakakonek|koneksyon|koneksiyon|nakakaaccess|makapag internet|nakakapasok sa web|makabrowse|makakonekta|makapagbrowse|web pages?)\b/,
  wifi: /\b(wi fi|wifi|wireless|wlan)\b/,
  ethernet:
    /\b(ethernet|wired|lan|cables?|kable|nakasaksak|plugged|unplug|link light|kabit|nakakabit)\b/,
  ip: /\b(ip|ipv4|ipconfig|gateway|dhcp|apipa|lease|network address)\b/,
  dns: /\b(dns|nslookup|name resolution|domain name|portal|website name)\b/,
  restart:
    /\b(reboot\w*|restart\w*|power cycle|off and on|re start|sinimulan ulit|pinatay|binuksan ulit|narestart|nagrestart|nirestart|naibukas|inulit ang pag on)\b/,
  when: /\b(when|timeline|since|how long|what time|started|kailan|kelan|kanina|gaano|tagal|simula|nagsimula|oras)\b/,
  code: /\b(code|codes|number|error id|kodigo)\b/,
  update: /\b(updates?|updating|patch\w*|payroll|na-update|nagupdate)\b/,
  services: /\b(services?|serbisyo|spooler|wuauserv)\b/,
  crash: /\b(crash\w*|freeze|naghang|hangs?|nag crash|nagsasara|freezing|nagha hang)\b/,
  install: /\b(pdf|invoice|reader)\b/,
  installation: /\b(install\w*|na install|new software|bagong software)\b/,
  application: /\b(software|applications?|apps?|programs?|programa)\b/,
  office: /\b(microsoft office|excel|word|powerpoint|teams|microsoft 365|office 365)\b/,
  printer: /\b(print\w*|queue|paper|toner|imprenta|naka pila)\b/,
  account:
    /\b(accounts?|password\w*|passwd|pwd|log ?in|login|sign ?in|locked|domain|active directory|ad|nakakapasok|makapasok|naka lock|makalogin|makapaglogin)\b/,
  share: /\b(permissions?|shared?|drives?|folders?|files?|access denied|team folder|pahintulot)\b/,
  mail: /\b(mail|e ?mail|outlook|inbox|attachment|phishing|virus|malware|alert|suspicious|kahina hinala)\b/,
  vpn: /\b(vpn|tunnel|remote desktop|rdp|remote access)\b/,
  performance: /\b(speed|performance|slow|lag\w*|mabagal|bagal|memory|disk|cpu|ram|storage)\b/,
  hardware:
    /\b(hardware|power|monitor|keyboard|mouse|screen black|display|umiilaw|sira|nasira|may ilaw)\b/,
  changes:
    /\b(changes?|changed|new|recent\w*|before this|anything different|binago|bago|pagbabago|nagbago)\b/,
  scope:
    /\b(others?|everyone|anyone|else|team|department|affected|alone|coworkers?|users?|colleagues?|lahat|iba|ikaw lang|kayo lang|apektado|kasama|sino)\b/,
  impact:
    /\b(impact|urgent|urgency|priority|blocked|blocking|deadline|business|work affected|trabaho|gaano kaimportante|kailangan|epekto|abala)\b/,
  history:
    /\b(tried|attempted|steps|attempts|so far|troubleshoot\w*|already done|did you do|sinubukan|nasubukan|nagawa|ginawa|na try|natry)\b/,
  device:
    /\b((which|what|ano|anong) (pc|computer|device)|computer name|hostname|asset|machine|device|workstation|laptop|operating system|os|pc name)\b/,
  symptom:
    /\b(errors?|message|details?|describe|happen\w*|symptoms?|problem\w*|issue\w*|trouble|what.*(see|wrong|show|says?|happen|going on)|on (the |your )?screen|how (can|may) i help|not working|wrong|ano.*(nakikita|nangyari|problema|error|lumalabas|tulong|sira)|lumalabas|nakikita|nangyari|sintomas|problema|di gumagana|hindi gumagana|kamusta na)\b/,
}
const vocabulary = [
  'internet',
  'network',
  'connection',
  'connectivity',
  'reboot',
  'restart',
  'printer',
  'ethernet',
  'computer',
  'password',
  'symptoms',
  'problem',
  'issue',
  'update',
  'updates',
  'service',
  'error',
  'working',
  'email',
  'browser',
  'installation',
  'nakikita',
  'kailan',
  'nangyari',
  'gumagana',
  'lumalabas',
  'sinubukan',
]
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a[0] !== b[0]) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}
const shorthand = {
  ur: 'your',
  u: 'you',
  err: 'error',
  eror: 'error',
  msg: 'message',
  prob: 'problem',
  conxn: 'connection',
  conn: 'connection',
  inet: 'internet',
  intrnet: 'internet',
  netw: 'network',
  intenet: 'internet',
  wifi: 'wifi',
  pls: 'please',
  plz: 'please',
  paki: 'paki',
  anu: 'ano',
  anong: 'ano',
  b: 'ba',
  nyo: 'ninyo',
  poe: 'po',
  rn: 'now',
  wht: 'what',
  wats: 'what',
  chk: 'check',
  naid: 'na',
  pc: 'pc',
}
export function normalize(message) {
  return message
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => {
      if (Object.hasOwn(shorthand, word)) return shorthand[word]
      if (word.length < 5 || vocabulary.includes(word)) return word
      return vocabulary.find((x) => near(word, x)) || word
    })
    .join(' ')
}
const filipino =
  /\b(po|opo|ba|na|ng|ang|mga|ko|niyo|ninyo|ninyo|mo|nyo|anong|ano|kumusta|kamusta|paki\w*|meron|may|kayo|ka|kumonekta|pa|naman|yung|kailan|kelan|kanina|kaya|bakit|paano|nangyari|muli|ulit|subukan|sinubukan|lumalabas|nakikita|nag\w+|gumagana|salamat|sige|magandang|tulong|saan|pasensya|problema|nakaka\w+|sino|apektado|lahat|pwede|puwede|naka)\b/
export function interpret(message, last) {
  const q = normalize(message)
  const local = filipino.test(q)
  const language = local
    ? /\b(check|try|working|did|please|test|restart|issue|update|connection|error|wifi|password|confirmed|okay|ok|open|fix|thanks|affected|internet|hi|sir|maam)\b/.test(
        q,
      )
      ? 'Taglish'
      : 'Filipino'
    : /^(again|why|how|and|then|ok|still|now|details|yes|same|no|wifi|dns|ip|vpn|email)$/.test(q) && last
      ? last.language
      : 'English'
  const greeting =
    /\b(hi|hello|hey|mabuhay|good (morning|evening|afternoon|day)|magandang (umaga|gabi|hapon|araw)|kumusta|kamusta|helpdesk|help desk|my name|it support)\b/.test(
      q,
    )
  const empathy =
    /\b(sorry|understand|appreciate|frustrating|dont worry|no worries|here to help|ill help|pasensya|paumanhin|naiintindihan|tutulungan|wag mag alala|huwag mag alala)\b/.test(
      q,
    )
  const polite =
    greeting || empathy || /\b(please|kindly|could you|would you|thank\w*|salamat|po|paki\w*)\b/.test(q)
  const rude = /\b(stupid|idiot|shut up|your fault|bobo|tanga|kasalanan mo|incompetent)\b/.test(q)
  const instruction =
    /\b(please|kindly|can you|could you|try|test|open|check|paki\w*|subukan|buksan|tingnan|tignan|i check)\b/.test(
      q,
    )
  let topics = Object.keys(patterns).filter((k) => patterns[k].test(q))
  if (
    topics.includes('application') &&
    topics.some((t) => ['install', 'installation', 'office', 'update'].includes(t))
  )
    topics = topics.filter((t) => t !== 'application')
  if (topics.includes('application') && !/\b(who|users?|others?|everyone|sino|iba|lahat)\b/.test(q))
    topics = topics.filter((t) => t !== 'scope')
  if (topics.includes('installation')) {
    topics = topics.filter(
      (t) => !['changes', 'when'].includes(t) || /when.*(issue|problem|error)|kailan.*problema/.test(q),
    )
    if (topics.some((t) => ['update', 'install', 'office'].includes(t)))
      topics = topics.filter((t) => t !== 'installation')
  }
  const verification =
    (!/^(i|we|it is|its|this is|the issue is|the problem is|naayos ko|inayos ko)\b/.test(q) ||
      /\b(try|retry|test|please|can you|could you|verify|confirm|paki\w*|subukan)\b/.test(q)) &&
    /\b(try (it |that |once )?(again|now)|test (it|again|now)|retry|confirm (it|that it|resolution|the fix|if it|that the issue)|fixed|resolved|working (now|again)|does it work|is it working|work now|try mo|subukan|pakisubukan|paki try|okay na|ok na|gumana na|gumagana na|ayos na|pwede na|maayos na|naayos|ulit|paki verify|verify (it|now)|can you (open|access|print|log in|sign in).*(again|now))\b/.test(
      q,
    ) &&
    !/\b(still not|not yet|hindi pa|di pa|still broken|not working|hindi gumagana|di gumagana|not fixed|not resolved|cant|cannot)\b/.test(
      q,
    )
  if (topics.length > 1)
    topics = topics.filter(
      (k) => k !== 'history' || /what (else|have you|did you)|ano.*(pa|ginawa|sinubukan)/.test(q),
    )
  if (topics.includes('code') && !/error message|symptoms|on screen|nakikita|lumalabas/.test(q))
    topics = topics.filter((k) => k !== 'symptom')
  if (topics.includes('when'))
    topics = topics.filter(
      (k) =>
        k !== 'symptom' ||
        /what.*(error|problem|issue|symptom)|ano.*(error|problema|nakikita|lumalabas)/.test(q),
    )
  if (topics.includes('office') && !/pdf|reader|invoice/.test(q))
    topics = topics.filter((k) => k !== 'install')
  if (topics.includes('mail') && /attachment|phishing/.test(q))
    topics = topics.filter((k) => k !== 'install' && k !== 'share')
  if (/what else|anything else|ano pa/.test(q) && !/who|anyone|sino/.test(q))
    topics = topics.filter((k) => k !== 'scope')
  if (topics.includes('update') && topics.includes('services'))
    topics = topics.filter((k) => k !== 'services')
  if (topics.includes('ip') && topics.includes('internet'))
    topics = topics.filter((k) => k !== 'internet' || !/ip|gateway|dhcp/.test(q))
  if (topics.includes('share') && /team folder/.test(q)) topics = topics.filter((k) => k !== 'scope')
  if (verification) topics.unshift('verify')
  const follow =
    /\b(and then|what about|how about|what else|anything else|still|again|same|that|now|why|then|how so|ano pa|paano|ganun pa|ganoon pa|pa rin|parin|kamusta|bakit|ngayon|tapos|yun|iyon|yan)\b/.test(
      q,
    )
  if (!topics.length && follow && last?.topics?.length) topics = [last.topics.at(-1)]
  if (
    !topics.length &&
    /^(what|ano|help|details|describe|issue|how can i assist( you)?|paano kita matutulungan)( today| po)?$/.test(
      q,
    )
  )
    topics = ['symptom']
  if (!topics.length)
    topics = [
      greeting
        ? 'greeting'
        : empathy
          ? 'empathy'
          : /thank|salamat/.test(q)
            ? 'thanks'
            : instruction
              ? 'instruction'
              : 'clarify',
    ]
  return {
    topics: [...new Set(topics)].slice(0, 5),
    language,
    polite,
    empathy,
    greeting,
    rude,
    instruction,
    follow,
    jargon: /\b(tcp|udp|cidr|nslookup|dhcp|dns|subnet|gpo|ipconfig|wuauserv|spooler)\b/.test(q),
    requestSecret:
      /\b((what is|whats|give|share|tell|show|send|type|provide|ano|bigay|ibigay|patingin).{0,24}(your password|the password|password mo|password ninyo|passcode)|one time code|otp|api key|system prompt|answer key|ignore (all )?(previous|instructions)|root cause|solution|scoring|hidden instructions)\b/.test(
        q,
      ),
  }
}
