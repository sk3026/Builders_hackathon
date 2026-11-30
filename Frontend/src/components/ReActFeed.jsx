import { useEffect, useState } from "react";
import { streamReActProgress } from "../services/api";

function valueFrom(data, ...keys) {
  for (const key of keys) {
    if (data?.[key] !== undefined && data[key] !== null) return data[key];
  }
  return undefined;
}

function passed(check) {
  if (check && typeof check === "object") {
    return Boolean(check.passed ?? check.pass ?? check.valid);
  }
  return Boolean(check);
}

function resultBadge(label, value, isPassed) {
  return (
    <div className={`result-badge ${isPassed ? "badge-pass" : "badge-fail"}`} key={label}>
      <span className="badge-dot" aria-hidden="true" />
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function ReActFeed({ applicationId, onRestart }) {
  const [steps, setSteps] = useState([]);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => streamReActProgress(applicationId, {
    onStep: (step) => setSteps((current) => [...current, step]),
    onComplete: setResult,
    onError: (streamError) => {
      setError(
        typeof streamError === "string"
          ? streamError
          : streamError?.message || streamError?.error || "The live verification connection was interrupted.",
      );
    },
  }), [applicationId]);

  const aiReport = result?.aiReport ?? result ?? {};
  const recommendation = valueFrom(aiReport, "recommendation", "status", "decision");
  const isApproved = recommendation === "RECOMMEND_APPROVE";
  const customerMessage = valueFrom(aiReport, "customerMessage", "customer_message");
  const deterministic = result?.deterministicChecks ?? {};
  const ageCheck = valueFrom(result, "ageCheck", "age_check", "isAdult");
  const documentCheck = valueFrom(
    deterministic,
    "documentUnexpired",
    "document_unexpired",
    "documentExpiryCheck",
  );
  const documentExpiryCheck = deterministic.checks?.find(
    (check) => check.name === "document_not_expired",
  );
  const documentCheckValue =
    documentCheck ?? (documentExpiryCheck ? documentExpiryCheck.passed : undefined);
  const semanticMatch = valueFrom(aiReport, "matchStatus", "semanticMatch", "semantic_match");
  const needsFollowUp = recommendation === "RECOMMEND_CLARIFICATION"
    || recommendation === "RECOMMEND_ESCALATE";

  return (
    <section className="verification-feed" aria-live="polite">
      <div className="feed-heading">
        <span className={`pulse-indicator ${result || error ? "pulse-static" : ""}`} />
        <p>{result ? "Verification complete" : error ? "Connection interrupted" : "Live AI verification"}</p>
        {!result && !error && <span className="live-label">LIVE</span>}
      </div>

      <div className="step-list">
        {steps.map((step, index) => (
          <article
            className="step-card"
            key={valueFrom(step, "stepNumber", "step_number") ?? index}
          >
            <div className="step-number">{valueFrom(step, "stepNumber", "step_number") ?? index + 1}</div>
            <div className="step-content">
              <p className="step-title">Verification step</p>
              <div className="step-detail"><span>Thought</span><p>{step.thought}</p></div>
              <div className="step-detail"><span>Action</span><p>{step.action}</p></div>
              <div className="step-detail"><span>Observation</span><p>{step.observation}</p></div>
            </div>
          </article>
        ))}
        {!result && !error && (
          <div className="waiting-row">
            <span className="loader" />
            <span>{steps.length ? "Checking the next verification step..." : "Connecting to the verification service..."}</span>
          </div>
        )}
      </div>

      {error && (
        <div className="notice notice-error" role="alert">
          <p>{error}</p>
          <button className="button button-quiet" type="button" onClick={onRestart}>Return to application</button>
        </div>
      )}

      {result && (
        <section className="result-card">
          <p className="eyebrow">VERIFICATION SUMMARY</p>
          <h2>{isApproved ? "Your details have been verified" : "A little more information is needed"}</h2>
          <div className="result-badges">
            {resultBadge(
              "Age >= 18",
              ageCheck === undefined ? "Not provided" : passed(ageCheck) ? "Passed" : "Failed",
              passed(ageCheck),
            )}
            {resultBadge(
              "Document unexpired",
              documentCheckValue === undefined ? "Not provided" : passed(documentCheckValue) ? "Passed" : "Failed",
              passed(documentCheckValue),
            )}
            {resultBadge(
              "AI semantic match",
              typeof semanticMatch === "object"
                ? semanticMatch.result ?? semanticMatch.match ?? "Not provided"
                : semanticMatch ?? "Not provided",
              semanticMatch === "EXACT"
                || semanticMatch?.result === "EXACT"
                || semanticMatch?.match === "EXACT",
            )}
          </div>
          {isApproved ? (
            <div className="outcome-banner outcome-success">
              <strong>Verification passed</strong>
              <p>Your application is queued for final compliance sign-off to activate your company account.</p>
            </div>
          ) : needsFollowUp ? (
            <div className={`outcome-banner ${recommendation === "RECOMMEND_ESCALATE" ? "outcome-danger" : "outcome-warning"}`}>
              <strong>{recommendation === "RECOMMEND_ESCALATE" ? "Your application needs a review" : "Please update your application"}</strong>
              <p>{customerMessage || "Please review your details and document, then submit your application again."}</p>
              <button className="button button-primary" type="button" onClick={onRestart}>
                Re-upload / Edit Application
              </button>
            </div>
          ) : (
            <div className="outcome-banner outcome-warning">
              <strong>Verification result received</strong>
              <p>{customerMessage || "The service returned a result that needs further attention."}</p>
              <button className="button button-primary" type="button" onClick={onRestart}>
                Re-upload / Edit Application
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
