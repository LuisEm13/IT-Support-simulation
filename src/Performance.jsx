import React from 'react'
export function Performance({ result }) {
  const p = result.performance
  if (!p) return null
  return (
    <section className="desk-report stack">
      <h3>Incident performance</h3>
      <div className="score-grid">
        {Object.entries({
          Technical: p.technical,
          Communication: p.communication,
          Troubleshooting: p.troubleshooting,
          Documentation: p.documentation,
          'Customer satisfaction': p.satisfaction,
        }).map(([name, value]) => (
          <div key={name}>
            <span>{name}</span>
            <strong>{value}%</strong>
          </div>
        ))}
      </div>
      <p>
        SLA · {p.sla} · {p.repeated} repeated questions · {p.rude} communication concerns
      </p>
      <details>
        <summary>How the scores work</summary>
        <p>
          Overall score uses completed objectives minus four points per mistake, capped at 40 points in
          penalties. Technical checks cover investigation, diagnosis, verification and avoiding errors.
          Communication considers symptoms, courtesy, empathy, scope and confirmation. Repetition and
          inappropriate requests reduce it.
        </p>
        <p>
          Troubleshooting includes triage and SLA. Documentation checks the diagnosis and evidence of a
          repair and test in your notes. Satisfaction estimates the effect of communication, restoration
          and timeliness. These coaching scores do not change the pass mark.
        </p>
      </details>
      {p.correct.length > 0 && (
        <details>
          <summary>Correct actions · {p.correct.length}</summary>
          {p.correct.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </details>
      )}
      {p.recommendations.length > 0 && (
        <div>
          <strong>Next time</strong>
          {p.recommendations.map((x) => (
            <p key={x}>{x}</p>
          ))}
        </div>
      )}
      <p>Recommended topics · {p.topics.join(' · ')}</p>
    </section>
  )
}
