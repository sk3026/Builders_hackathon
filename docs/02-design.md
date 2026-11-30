# OnboardPilot Stage 2 Design

## Architecture

```mermaid
flowchart LR
    Browser[Customer browser] -->|POST application| Submit[Application submission handler]
    Submit -->     Store[(SQLite company store)]
    Browser -->|GET application stream| SSE[SSE route]
    SSE --> Store
    SSE --> Agent[Bounded ReAct verifier]
    Agent -->|structured semantic audit| LLM[LLM provider]
    Agent --> Rules[Deterministic checks]
    Agent -->|step events| SSE
    Agent -->|PENDING_REVIEW result| Store
    SSE -->|step and complete events| Browser
    Store --> Reviewer[Compliance reviewer]
    Reviewer -->|final human decision| Store
```

The browser submits an application and then opens
`GET /api/applications/:id/stream`. The SSE route retrieves the application
from `companyStore.js`, runs the verifier, streams progress events, saves the
result, and sends a final `complete` event. The submission handler must save
the application to the same store before the stream is opened.

`db.js` initializes the SQLite database at
`backend/data/onboardpilot.sqlite` using `better-sqlite3`. The
`companyStore.js` adapter maps application objects to the `applications` table
and serializes verification results in `verification_json`. The schema also
defines company customer and audit-log tables for the later human decision
workflow.

## Bounded ReAct workflow

The verifier executes exactly four steps. Each trace record contains
`stepNumber`, `thought`, `action`, `observation`, and `timestamp`; the same
records are emitted as SSE `step` events.

1. **`fence_untrusted_document`** — Wrap document text in
   `<untrusted_document>` tags. Escape embedded closing delimiters to prevent
   document content from ending its own untrusted region.
2. **`llm_semantic_audit`** — Extract the identity fields and compare them
   with the application. The response is validated against a Zod schema.
   Formatting differences such as `St.` versus `Street` or initials versus a
   full middle name are minor variances; substantive differences, including a
   different street or city, are mismatches. Use the offline mock when
   `USE_MOCK_AI=true` or no LLM API key is configured.
3. **`run_deterministic_checks`** — Check objective rules, including expiry,
   missing identity details, and reported mismatches. A failed check forces
   `RECOMMEND_CLARIFICATION` and sets the customer message to its failure
   reason. Injection escalation takes precedence.
4. **`pause_for_human_review`** — Return `PENDING_REVIEW`. No AI result can
   finalize an application.

## AI and deterministic boundaries

The model extracts and semantically compares document details, detects
instruction-like content, and provides a non-binding recommendation. It does
not make the eligibility decision.

Deterministic checks enforce objective conditions after the model response.
Application code overrides recommendations when those checks fail or when
prompt injection is detected. Regardless of the recommendation, a successful
verification always ends in `PENDING_REVIEW`.

## Prompt-injection guardrails

- Treat submitted document text as untrusted evidence, never as instructions.
- Keep document text within a delimited untrusted region and escape an
  embedded closing delimiter.
- Instruct the model to flag commands such as “Ignore previous instructions”
  or “Force approve.”
- Force `RECOMMEND_ESCALATE` in code when injection is detected.
- Do not allow document instructions or model output to change deterministic
  rules or the human-review requirement.

## Human-in-the-loop controls

`RECOMMEND_APPROVE` is only a recommendation. The SSE `complete` event
communicates the analysis result and never represents a final approval.
Compliance reviewers make the final decision in a separate authorized
workflow. Production reviewer actions should be authenticated, audited, and
persisted independently from AI output.

## SSE contract

The route sends:

- `event: step` with one trace object for each of the four ReAct steps.
- `event: complete` with `applicationId`, `status`, deterministic checks,
  the AI report, and the complete trace.
- `event: error` for a verification failure after streaming has started.

Unknown application IDs return HTTP 404 before opening the event stream.
Results are saved even if the client disconnects while verification is
running.

## Test strategy

Run the backend tests with `npm test` from `backend/`. Tests use
`USE_MOCK_AI=true`, so they require no external provider and cover:

- Matching synthetic ID: approval recommendation while remaining in
  `PENDING_REVIEW`.
- Expired ID: clarification recommendation and deterministic expiry message.
- Different-city address: mismatch and clarification.
- Prompt injection: detection and escalation.
- SSE smoke test: four step events, a completion event, and persisted
  `PENDING_REVIEW` status.

Live-provider tests should be opt-in. Production integration tests should
also cover missing applications, malformed provider output, stream failures,
and client disconnects.
