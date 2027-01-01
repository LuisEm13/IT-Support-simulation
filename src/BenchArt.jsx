import React from 'react'
export const locations = [
  [21, 20, 437, 406],
  [147, 89, 121, 109],
  [295, 56, 81, 196],
  [70, 100, 67, 83],
  [491, 213, 192, 196],
  [506, 37, 146, 150],
  [64, 279, 264, 37],
  [398, 292, 44, 71],
  [392, 83, 47, 135],
  [323, 379, 94, 34],
]
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => <g key={i}>{fn(i)}</g>)
function Fan({ x, y, r }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ') scale(' + r / 50 + ')'}>
      <rect x="-52" y="-52" width="104" height="104" rx="7" fill="#192129" stroke="#92989e" />
      <circle r="48" fill="#080c12" stroke="#566374" strokeWidth="3" />
      {repeat(11, (i) => (
        <path
          transform={'rotate(' + (i * 360) / 11 + ')'}
          d="M-7 1Q-24-18-12-42Q2-48 12-43Q-4-31 6 0"
          stroke="#676e75"
          strokeWidth=".7"
          fill="url(#blade)"
        />
      ))}
      <circle r="15" fill="#1e252e" stroke="#576575" />
      <circle r="12" fill="#0e141b" />
      <path d="m-7 3 5-9h8L0 4z" fill="#6ca1b2" />
    </g>
  )
}
function Socket({ x, y, w, h, n = 20 }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <rect width={w} height={h} stroke="#5e6971" fill="#091114" />
      {repeat(n, (i) => (
        <rect
          x={4 + (i * (w - 8)) / n}
          y="3"
          width={((w - 10) / n) * 0.45}
          height={h - 6}
          fill="url(#gold)"
        />
      ))}
      <path stroke="#161819" strokeWidth="3" d={'M0 ' + h / 2 + 'h' + w} />
    </g>
  )
}
function Screw({ x, y }) {
  return (
    <g transform={'translate(' + x + ' ' + y + ')'}>
      <circle r="6" fill="#bbc1b8" stroke="#c19d55" />
      <circle r="4" fill="#58616a" />
      <path d="M-3 0H3M0-3V3" stroke="#10151b" strokeWidth="2" />
    </g>
  )
}
export function Motherboard({ kit }) {
  const has = (i) => kit.placed.includes(i)
  return (
    <svg
      className="motherboard"
      viewBox="0 0 710 452"
      role="img"
      aria-label="ATX chassis and system board with connectors"
    >
      <defs>
        {Object.entries({
          metal: ['#f5f6ed', '#767e84', '#cfd5d5'],
          gold: ['#8e6024', '#fbd88c', '#bd7d2c'],
          blade: ['#171c22', '#414c55', '#1c252d'],
          pcb: ['#122927', '#16433d', '#10282a'],
          steel: ['#3c4852', '#1b232c', '#303940'],
        }).map(([k, cs]) => (
          <linearGradient key={k} id={k} x2="1" y2=".45">
            {cs.map((color, i) => (
              <stop key={i} offset={i * 0.5} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <pattern width="5" height="5" id="pins" patternUnits="userSpaceOnUse">
          <circle fill="#f1c271" cx="2" cy="2" r="1.2" />
        </pattern>
        <pattern width="8" height="8" id="mesh" patternUnits="userSpaceOnUse">
          <circle fill="#090c10" cx="4" cy="4" r="3" />
        </pattern>
        <pattern width="4" height="6" id="fins" patternUnits="userSpaceOnUse">
          <rect width="2" height="6" fill="#7c898c" />
        </pattern>
      </defs>
      <rect
        x="2"
        y="2"
        width="706"
        height="448"
        fill="url(#steel)"
        stroke="#747e89"
        strokeWidth="4"
        rx="8"
      />
      <rect
        x="14"
        y="14"
        width="682"
        height="424"
        fill="#141a20"
        stroke="#090d12"
        strokeWidth="4"
        rx="4"
      />
      <path d="M471 16V437M481 199H698" stroke="#394650" strokeWidth="7" />
      <g opacity={has(0) ? 1 : 0.49}>
        <rect x="21" y="20" width="437" height="406" fill="url(#pcb)" stroke="#869b8d" strokeWidth="2" />
        {repeat(30, (i) => (
          <path
            d={
              'M' +
              (50 + i * 9) +
              ' 25v' +
              (44 - i) +
              'l45 45v115l-60 60v' +
              (61 + i) +
              'L' +
              (126 + i * 6) +
              ' 409'
            }
            fill="none"
            stroke={i % 4 ? '#76967d' : '#a99856'}
            strokeWidth=".8"
            opacity=".45"
          />
        ))}
        {repeat(12, (i) => (
          <path
            d={'M445 ' + (225 + i * 5) + 'h-54l-70 70v65h-210'}
            stroke="#7ea591"
            fill="none"
            opacity=".46"
          />
        ))}
        {repeat(6, (i) => (
          <g transform={'translate(21 ' + (46 + i * 38) + ')'}>
            <rect width="39" height="33" rx="2" fill="url(#metal)" />
            <rect x="2" y="3" width="6" height="27" fill="#222e3c" />
            <path d="M13 6h18M13 26h18" stroke="#686e73" />
          </g>
        ))}
        <path d="M66 37H268V65H121L93 97V203H67Z" fill="#25333d" stroke="#7a898d" />
        <rect x="74" y="41" width="185" height="20" fill="url(#fins)" />
        {repeat(8, (i) => (
          <g transform={'translate(' + (146 + 15 * i) + ' 73)'}>
            <circle r="6" fill="url(#metal)" stroke="#121923" />
            <path d="M-4 0h8M0-4v8" stroke="#718488" />
          </g>
        ))}
        {repeat(6, (i) => (
          <g transform={'translate(112 ' + (103 + i * 16) + ')'}>
            <rect height="13" width="14" fill="#596269" />
            <circle cx="20" cy="6" r="5" fill="url(#metal)" />
          </g>
        ))}
        <rect
          x="147"
          y="90"
          width="120"
          height="108"
          rx="6"
          fill="url(#metal)"
          stroke="#151719"
          strokeWidth="4"
        />
        <rect x="157" y="99" width="97" height="89" fill="#4d4025" stroke="#2e332d" />
        <rect x="159" y="101" width="93" height="85" fill="url(#pins)" />
        <rect x="195" y="130" width="24" height="29" fill="#191a1b" />
        <path d="M267 94L277 94V201L270 212" fill="none" stroke="#e3e7e8" strokeWidth="3" />
        {has(1) && (
          <>
            <rect
              x="160"
              y="102"
              width="91"
              height="83"
              fill="url(#metal)"
              stroke="#023f31"
              strokeWidth="5"
            />
            <text x="180" y="141">
              CPU 8C
            </text>
            <text x="176" y="157">
              3.60 GHz
            </text>
          </>
        )}
        <Socket x={79} y={185} w={37} h={12} n={4} />
        {has(3) && (
          <>
            <Fan x={206} y={144} r={66} />
            <path d="M152 152Q107 126 95 189" stroke="#202429" fill="none" strokeWidth="5" />
          </>
        )}
        {repeat(4, (i) => (
          <g transform={'translate(' + (296 + i * 20) + ' 55)'}>
            <rect width="16" height="195" fill={i % 2 ? '#858987' : '#13191c'} stroke="#000" />
            <rect x="4" y="8" width="8" height="180" fill="#090e12" />
            <path d="M4 119H12M1 4h14M1 191h14" stroke="#dbdbd3" strokeWidth="5" />
            {i === 1 && has(2) && (
              <rect
                x="1"
                y="6"
                width="14"
                height="183"
                fill="#263344"
                stroke="#58b9e2"
                strokeWidth="2"
              />
            )}
          </g>
        ))}
        <g transform="translate(428 91) rotate(90)">
          <Socket w={119} h={27} x={0} y={0} n={12} />
        </g>
        <rect x="349" y="269" width="48" height="83" fill="#15212a" stroke="#586369" />
        <rect x="354" y="274" width="38" height="73" fill="url(#fins)" />
        <Socket x={75} y={287} w={245} h={17} n={81} />
        <Socket x={75} y={322} w={85} h={12} n={29} />
        <Socket x={75} y={361} w={245} h={16} n={81} />
        <rect
          x="123"
          y="223"
          width="158"
          height="37"
          fill={kit.m2 ? '#0d181e' : '#193c36'}
          stroke="#d0cc91"
        />
        <Screw x={132} y={241} />
        <rect x="267" y="224" width="14" height="35" fill="#111" />
        <text x="148" y="246" fill="#e0dabb">
          {kit.m2 ? 'NVMe • 1 TB' : 'M.2   PCIe 4.0'}
        </text>
        <circle cx="48" cy="322" r="19" fill="url(#metal)" stroke="#202023" strokeWidth="5" />
        <text x="44" y="328">
          +
        </text>
        {repeat(3, (i) => (
          <rect
            key={i}
            x="407"
            y={294 + 22 * i}
            width="36"
            height="18"
            rx="2"
            fill="#222931"
            stroke="#8e999e"
          />
        ))}
        <Socket x={336} y={388} w={73} h={16} n={10} />
        {repeat(6, (i) => (
          <Socket x={65 + i * 42} y={391} w={34} h={12} n={6} />
        ))}
        <g fill="#d4ded5" fontSize="9">
          <text x="157" y="216">
            LGA 1700
          </text>
          <text x="295" y="43">
            DDR5 A2
          </text>
          <text x="85" y="280">
            PCIEX16
          </text>
          <text x="353" y="376">
            F_PANEL
          </text>
          <text x="392" y="282">
            SATA 0
          </text>
          <text x="392" y="78">
            ATX_PWR
          </text>
        </g>
        {has(6) && (
          <>
            <rect
              x="34"
              y="272"
              width="298"
              height="75"
              rx="7"
              fill="#363a40"
              stroke="#151921"
              strokeWidth="5"
            />
            <Fan x={78} y={310} r={31} />
            <Fan x={159} y={310} r={31} />
            <Fan x={239} y={310} r={31} />
            <text x="285" y="312" fill="white">
              GPU
            </text>
          </>
        )}
        {[32, 444].map((x) => [31, 262, 415].map((y) => <Screw x={x} y={y} key={x + '-' + y} />))}
      </g>
      <rect x="496" y="221" width="180" height="184" fill="url(#mesh)" />
      <rect x="509" y="37" width="144" height="143" stroke="#6a7480" fill="none" strokeDasharray="4 3" />
      {has(4) ? (
        <>
          <rect x="498" y="222" width="176" height="177" fill="#25292b" stroke="#66737c" />
          <Fan x={586} y={306} r={70} />
          {repeat(7, (i) => (
            <circle cx="586" cy="306" r={15 + 9 * i} stroke="#7e8a91" fill="none" strokeWidth="1.5" />
          ))}
          <text x="525" y="391" fill="white">
            ATX • 650 W
          </text>
        </>
      ) : (
        <text x="546" y="316" fill="#acb5bf">
          PSU BAY
        </text>
      )}
      {has(5) ? (
        <>
          <rect x="512" y="37" width="141" height="143" rx="4" fill="url(#steel)" stroke="#939a9f" />
          <rect x="524" y="48" width="117" height="105" fill="#101c24" />
          <text x="544" y="96" fill="#ecf5ff" fontSize="24">
            SSD
          </text>
          <text x="545" y="125" fill="#90a8bc">
            SATA 1TB
          </text>
          <Socket x={530} y={169} w={70} h={13} />
        </>
      ) : (
        <text x="535" y="112" fill="#aab4c1">
          2.5” SATA
        </text>
      )}
      {has(7) && <path d="M420 303H476V174H536" fill="none" stroke="#e3563d" strokeWidth="8" />}
      {has(8) &&
        repeat(5, (i) => (
          <path
            d={'M502 ' + (284 + i * 6) + 'Q467 ' + (260 + i * 7) + ' 423 ' + (122 + i * 8)}
            fill="none"
            stroke={['#eed271', '#171a1d', '#bd442e', '#101010', '#e1b352'][i]}
            strokeWidth="5"
          />
        ))}
      {has(9) && <path d="M380 393Q458 435 600 423" fill="none" stroke="#69aacf" strokeWidth="4" />}
    </svg>
  )
}
export function BenchTool({ kind }) {
  return (
    <svg viewBox="0 0 154 110" aria-hidden="true">
      {kind === 0 ? (
        <>
          {repeat(6, (i) => (
            <ellipse
              cx="73"
              cy={51 + i * 3}
              rx="49"
              ry="28"
              stroke={i % 2 ? '#086eaa' : '#4aa9d5'}
              strokeWidth="7"
              fill="none"
            />
          ))}
          <path stroke="#5fb9e0" strokeWidth="7" d="M23 64Q10 10 142 39" fill="none" />
        </>
      ) : kind === 1 ? (
        <g transform="rotate(-24 75 54)">
          <path d="M14 41h83l43-12v50l-44-13H14Z" fill="#f3ad1f" stroke="#ffdb6f" />
          <circle cx="34" cy="54" r="17" stroke="#ffbf38" fill="#273844" strokeWidth="9" />
          <path d="M104 42h27v26H104Z" fill="#293342" />
          <path d="M103 44l18 11-18 11" fill="#b9c9cf" />
        </g>
      ) : kind === 2 ? (
        <g transform="rotate(15 77 55)">
          <rect x="48" y="14" width="58" height="76" fill="#bdd7e388" stroke="#def4ff" strokeWidth="3" />
          {repeat(8, (i) => (
            <g>
              <rect x={52 + i * 6.5} y="17" width="4" height="24" fill="#f2bd54" />
              <path d={'M' + (54 + i * 6.5) + ' 44v28'} stroke="#9fcce0" strokeWidth="2" />
            </g>
          ))}
          <rect x="57" y="69" width="40" height="20" stroke="#d7f4ff" fill="none" />
          <path fill="#a1c2d3" d="M62 91h29v10H62Z" />
        </g>
      ) : kind === 3 ? (
        <g transform="rotate(25 78 55)">
          <path
            d="M30 17h48v44H30zM54 56l78 33M60 37l77 7"
            stroke="#15191f"
            strokeWidth="15"
            strokeLinejoin="round"
          />
          <path d="M82 67l57 25M80 38l60 6" stroke="#3487b3" strokeWidth="14" strokeLinecap="round" />
          <rect x="35" y="24" width="32" height="25" fill="#c0c7c8" />
          <rect x="40" y="29" width="21" height="14" fill="#172733" />
          <circle cx="67" cy="53" r="5" fill="#9eacbf" />
        </g>
      ) : (
        <>
          <rect x="25" y="6" width="67" height="98" rx="7" fill="#e6e6dc" />
          <rect x="95" y="6" width="34" height="98" rx="7" fill="#dddcd6" />
          <path fill="#30755d" d="M30 27h57v69H30zm69 0h25v69H99z" />
          {repeat(8, (i) => (
            <g>
              <circle cx="76" cy={34 + 8 * i} r="2" fill="#a4fa66" />
              <circle cx="110" cy={34 + 8 * i} r="2" fill="#beea57" />
            </g>
          ))}
          <rect x="42" y="6" width="21" height="13" fill="#222b30" />
          <rect x="102" y="6" width="20" height="13" fill="#222b30" />
          <text x="34" y="48" fontSize="9" fill="#fff">
            RJ45
          </text>
        </>
      )}
    </svg>
  )
}
