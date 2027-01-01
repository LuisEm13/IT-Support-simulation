import React, { useState } from 'react'
import { Performance } from './Performance'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Award, Download, Trophy, ArrowRight } from 'lucide-react'
import { useLab, Header, Button, Badge, getProgress, Modal } from './ui'
import { labs } from './engine/catalog'
const certificateUrl = (id) =>
  location.origin + import.meta.env.BASE_URL + '#verify/' + encodeURIComponent(id)
async function download(c) {
  const { jsPDF } = await import('jspdf'),
    pdf = new jsPDF({ orientation: 'landscape' })
  pdf.setFillColor('#101e3e').rect(0, 0, 297, 210, 'F')
  pdf.setDrawColor('#478eff').setLineWidth(1).rect(8, 8, 281, 194)
  const draw = (text, y, size, color = '#ffffff') => {
    pdf.setTextColor(color).setFontSize(size)
    pdf.text(text, 148, y, { align: 'center', maxWidth: 255 })
  }
  draw('LabDesk    /    IT LAB SIMULATOR', 37, 16, '#75bfff')
  draw('Certificate of completion', 67, 35)
  draw('Awarded to', 87, 14)
  draw(c.name, 105, 23)
  draw(c.title, 132, 21, '#8bd4ff')
  draw('Practical assessment passed on ' + new Date(c.date).toLocaleDateString(), 150, 13)
  draw('Verification ID   ' + c.id, 174, 11)
  const url = certificateUrl(c.id)
  draw(url, 184, 9)
  pdf.link(30, 176, 237, 13, { url })
  pdf.save('LabDesk-' + c.lab + '.pdf')
}
export function Chart({ rows }) {
  return (
    <div style={{ height: 235, minWidth: 0 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows}>
          <CartesianGrid vertical={false} stroke="#edf0f5" />
          <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
          <YAxis width={30} fontSize={11} allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="value" name="Result" fill="#3476ed" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
export default function Records({ page }) {
  const { data, go, start, say, user } = useLab(),
    [detail, view] = useState()
  if (page === 'certs')
    return (
      <>
        <Header title="Certificates" sub="Pass a timed assessment to earn a training certificate." />
        <div className="cards">
          {data.certs.map((c) => (
            <section className="panel stack" key={c.id}>
              <Award color="#3066e4" size={38} />
              <h3>{c.title}</h3>
              <strong>{c.name}</strong>
              <p>Issued {new Date(c.date).toLocaleDateString()}</p>
              <a className="link break-all" href={certificateUrl(c.id)} target="_blank" rel="noreferrer">
                {c.id}
              </a>
              <Button onClick={() => download(c).catch(() => say('Download failed. Try again.'))}>
                <Download size={16} />
                Download PDF
              </Button>
            </section>
          ))}
          <section className="panel stack">
            <h3>{data.certs.length ? 'Continue training' : 'No certificates yet'}</h3>
            <p>Complete all practical objectives within the time limit and meet the passing score.</p>
            <Button kind="light" onClick={() => go('assess')}>
              View assessments <ArrowRight size={16} />
            </Button>
          </section>
        </div>
      </>
    )
  const completed = Object.keys(labs).filter((id) => getProgress(data, id) === 100)
  return (
    <>
      <Header
        title="My progress"
        sub={
          completed.length +
          ' paths completed · ' +
          (Object.keys(labs).length - completed.length) +
          ' remaining'
        }
      />
      <div className="home">
        <div className="dashgrid">
          <section className="panel stack">
            <h2>Progress by path (%)</h2>
            <Chart
              rows={Object.keys(labs).map((id) => ({
                name: id.toUpperCase(),
                value: getProgress(data, id),
              }))}
            />
          </section>
          <section className="panel stack">
            <h2>Achievements</h2>
            {[
              ['First session', data.activity.length],
              ['First completed lab', completed.length],
              ['Support technician', completed.includes('desk')],
              [
                'Perfect assessment',
                data.results.some((x) => x.score === 100 && x.passed && x.mode === 'Assessment'),
              ],
              ['All paths complete', completed.length === Object.keys(labs).length],
            ]
              .map(([label, value]) => [label, user ? data.awards?.includes(label) : value])
              .map(([label, earned]) => (
                <div className="line" key={label}>
                  <Trophy size={19} color={earned ? '#ed990b' : '#aeb9cb'} />
                  {label}
                  <small>{earned ? 'Earned' : 'Locked'}</small>
                </div>
              ))}
          </section>
        </div>
        <section className="panel">
          <h2>Saved labs</h2>
          {Object.values(data.sessions)
            .filter((s) => !s.result)
            .map((s) => (
              <button key={s.key} className="listrow" onClick={() => start(s.w.lab, s.mode, s.w.ticket)}>
                <Badge id={s.w.lab} />
                {labs[s.w.lab][1]} · {s.mode}
                <span className="link ml-auto">Resume</span>
              </button>
            ))}
          {Object.values(data.sessions).every((s) => s.result) && <p>No unfinished sessions.</p>}
        </section>
        <section className="panel">
          <h2>Attempt history</h2>
          {data.results.map((r) => (
            <button className="listrow" key={r.key} onClick={() => view(r)}>
              <Badge id={r.id} />
              <div>
                <strong>
                  {labs[r.id][0]} · {r.mode}
                </strong>
                <small>{new Date(r.date).toLocaleString()}</small>
              </div>
              <span className="ml-auto">
                {r.score}% · {r.passed ? 'Passed' : 'Incomplete'}
              </span>
            </button>
          ))}
          {!data.results.length && <p>No submitted attempts.</p>}
        </section>
      </div>
      {detail && (
        <Modal title={labs[detail.id][1]} close={() => view(null)}>
          <p>
            {detail.score}% · {detail.passed ? 'Passed' : 'Incomplete'}
          </p>
          <p>
            {detail.errors.length} mistakes · {detail.missing.length} outstanding objectives
          </p>
          <Performance result={detail} />
          {detail.incident && (
            <details>
              <summary>Incident history</summary>
              <p>{detail.incident.cause}</p>
              <p className="whitespace-pre-wrap">{detail.incident.notes}</p>
              {detail.incident.chat.map(([question, answer], i) => (
                <div key={i}>
                  <strong>{question}</strong>
                  <p>{answer}</p>
                </div>
              ))}
            </details>
          )}
          {detail.checks?.map((c) => (
            <p key={c.name}>
              {c.done ? '✓' : '○'} {c.name}
            </p>
          ))}
          {(detail.checks ? detail.errors : detail.missing.concat(detail.errors)).map((item, i) => (
            <p key={i}>{item}</p>
          ))}
        </Modal>
      )}
    </>
  )
}
