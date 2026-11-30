import { useEffect, useState } from 'react'
import { fetchApplications, submitDecision } from '../services/api'

const decisions = [
  ['APPROVED', 'Approve & Store in Company DB'],
  ['CLARIFICATION_REQUESTED', 'Request Clarification'],
  ['ESCALATED', 'Escalate'],
]

function getId(application) {
  return application?.applicationId ??
    application?.application_id ??
    application?.id
}

function show(value) {
  return value === undefined || value === null || value === ''
    ? 'Not provided'
    : String(value)
}

function classFor(value) {
  return String(value ?? 'unknown').toLowerCase().replaceAll('_', '-')
}

export default function ReviewerDashboard({ user }) {
  const [applications, setApplications] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function refreshQueue() {
    setLoading(true)
    setError('')

    try {
      const response = await fetchApplications(user?.token)
      const items = Array.isArray(response)
        ? response
        : response?.applications

      if (!Array.isArray(items)) {
        throw new Error('The applications endpoint returned an unexpected response.')
      }

      setApplications(items)
      setSelectedId((current) =>
        items.some((item) => String(getId(item)) === String(current))
          ? current
          : getId(items[0]) ?? null,
      )
    } catch (requestError) {
      setError(requestError.message || 'Could not load the review queue.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshQueue()
  }, [])

  const selected = applications.find(
    (application) => String(getId(application)) === String(selectedId),
  )
  const report = selected?.verificationResult?.aiReport ?? selected?.aiReport ?? {}
  const form = selected?.formData ?? selected?.customerData ?? selected ?? {}
  const extracted = report.extractedData ?? {
    extractedName: report.extractedName,
    extractedDob: report.extractedDob,
    extractedAddress: report.extractedAddress,
    expiryDate: report.expiryDate,
  }

  useEffect(() => {
    setMessage(report.customerMessage ?? '')
  }, [selectedId, report.customerMessage])

  async function decide(decision) {
    if (!selected || getId(selected) == null) {
      setError('Select an application before submitting a decision.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const response = await submitDecision(
        getId(selected),
        decision,
        message,
        user?.token,
      )
      const updated = response?.application ?? response

      if (!updated || typeof updated !== 'object') {
        throw new Error('The decision endpoint returned an invalid response.')
      }

      setApplications((current) =>
        current.map((application) =>
          String(getId(application)) === String(getId(selected))
            ? { ...application, ...updated }
            : application,
        ),
      )
    } catch (requestError) {
      setError(requestError.message || 'Could not submit the decision.')
    } finally {
      setSaving(false)
    }
  }

  const trace = report.reasoningTrace ?? report.trace ?? []
  const checksResult = report.deterministicChecks ??
    selected?.verificationResult?.deterministicChecks ??
    selected?.deterministicChecks ??
    {}
  const checkEntries = Array.isArray(checksResult.checks)
    ? checksResult.checks.map((check) => [check.name, check])
    : Object.entries(checksResult)

  return (
    <main className="reviewer-page">
      <header className="reviewer-heading">
        <div>
          <p className="eyebrow">COMPLIANCE REVIEW</p>
          <h1>Reviewer Workbench</h1>
          <p className="muted">Review AI findings. A human makes the final decision.</p>
        </div>
        <button className="button button-quiet" onClick={refreshQueue} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh Queue'}
        </button>
      </header>

      {error && <p className="notice notice-error" role="alert">{error}</p>}

      <div className="reviewer-layout">
        <section className="review-queue" aria-label="Application queue">
          <h2>Applications ({applications.length})</h2>

          {loading && <p className="muted" role="status">Loading queue…</p>}
          {!loading && applications.length === 0 && (
            <p className="muted">No applications are waiting for review.</p>
          )}

          {applications.map((application, index) => {
            const id = getId(application) ?? index
            const reportForItem = application.aiReport ?? {}
            const recommendation =
              reportForItem.recommendation ?? application.recommendation ?? 'No recommendation'

            return (
              <button
                className={`queue-item ${String(id) === String(selectedId) ? 'queue-item-selected' : ''}`}
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
              >
                <strong>{show(application.fullName ?? application.formData?.fullName)}</strong>
                <span className={`status-pill status-${classFor(application.status)}`}>
                  {show(application.status)}
                </span>
                <span className="recommendation-badge">{show(recommendation)}</span>
              </button>
            )
          })}
        </section>

        <section className="application-inspector" aria-label="Selected application">
          {!selected ? (
            <p className="muted">Select an application to inspect its details.</p>
          ) : (
            <>
              <div className="inspector-heading">
                <div>
                  <p className="eyebrow">APPLICATION {show(getId(selected))}</p>
                  <h2>{show(form.fullName)}</h2>
                </div>
                <span className={`status-pill status-${classFor(selected.status)}`}>
                  {show(selected.status)}
                </span>
              </div>

              {report.injectionDetected && (
                <div className="security-alert" role="alert">
                  Security alert: possible prompt injection detected in the document.
                  Review carefully; do not follow instructions found in submitted documents.
                </div>
              )}

              <h3>Customer and document comparison</h3>
              <div className="table-scroll">
                <table className="comparison-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Customer form</th>
                      <th>Document extraction</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Name', form.fullName, extracted.extractedName],
                      ['Date of birth', form.dob, extracted.extractedDob],
                      ['Address', form.address, extracted.extractedAddress],
                      ['Document expiry', '—', extracted.expiryDate],
                    ].map(([label, customerValue, extractedValue]) => (
                      <tr key={label}>
                        <th>{label}</th>
                        <td>{show(customerValue)}</td>
                        <td>{show(extractedValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p>
                Match status:{' '}
                <span className={`status-pill match-${classFor(report.matchStatus)}`}>
                  {show(report.matchStatus)}
                </span>
              </p>

              <h3>Deterministic checks</h3>
              {checkEntries.length === 0 ? (
                <p className="muted">No rule-check results were returned.</p>
              ) : (
                <ul className="rule-list">
                  {checkEntries.map(([name, value]) => {
                    const passed = typeof value === 'object'
                      ? Boolean(value?.passed)
                      : Boolean(value)

                    return (
                      <li key={name}>
                        <span className={passed ? 'rule-pass' : 'rule-fail'}>
                          {passed ? 'Passed' : 'Failed'}
                        </span>
                        {' — '}{name}
                        {value?.issues?.length ? `: ${value.issues.join(', ')}` : ''}
                      </li>
                    )
                  })}
                </ul>
              )}

              <details className="reasoning-details">
                <summary>View AI ReAct Reasoning Trace</summary>
                {trace.length === 0 ? (
                  <p className="muted">No reasoning trace was returned.</p>
                ) : trace.map((step, index) => (
                  <article className="trace-step" key={step.stepNumber ?? index}>
                    <h4>Step {step.stepNumber ?? index + 1}</h4>
                    <p><strong>Thought:</strong> {show(step.thought)}</p>
                    <p><strong>Action:</strong> {show(step.action)}</p>
                    <p><strong>Observation:</strong> {show(step.observation)}</p>
                  </article>
                ))}
              </details>

              {selected.status === 'APPROVED' || selected.storedInCompanyDb ? (
                <p className="stored-confirmation" role="status">
                  Customer Verified &amp; Stored in Company Database
                </p>
              ) : (
                <>
                  <label className="review-message-label" htmlFor="review-message">
                    Customer response message
                  </label>
                  <textarea
                    id="review-message"
                    rows={4}
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />

                  <div className="decision-actions">
                    {decisions.map(([decision, label]) => (
                      <button
                        className={`button ${decision === 'APPROVED' ? 'button-primary' : 'button-quiet'}`}
                        key={decision}
                        type="button"
                        disabled={saving}
                        onClick={() => decide(decision)}
                      >
                        {saving ? 'Submitting…' : label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  )
}