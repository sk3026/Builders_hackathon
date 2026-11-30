# OnboardPilot — Architecture & APIs
#Team Name-Builders
#Details:
#Sahil
#Suraj Kumar
#Hemant Kumar
#Jayant Kumar

## Problem Statement

Customer onboarding often requires applicants to submit personal details and
identity documents, while compliance teams must manually compare those details,
check document expiry, and follow up on mismatches. This can make reviews slow
and inconsistent. Fully automated approval is also inappropriate for sensitive
identity decisions, especially when documents may contain misleading or
instruction-like text.

OnboardPilot streamlines document intake and verification by extracting and
checking identity details, highlighting potential mismatches or expired
documents, and giving reviewers a traceable recommendation. It keeps the final
decision with a human reviewer.

## Design

[View the OnboardPilot design board](https://excalidraw.com/#json=K5P5xCs025LloUzlavVa4,TlFljXSHW3BWfahBQc5iXQ)

## 1. System Diagram

```mermaid
flowchart TB
    UI["Frontend (React + Vite)"]
    API["Backend (Node.js + Express + pdf-parse)"]
    AI["4-Step ReAct Loop (Groq + Zod + JS Rules)"]
    DB[("Company Store (applications | company_customers | audit_logs)")]

    UI -->|"1. POST /api/auth/login"| API
    UI -->|"2. POST /api/applications (Form + PDF)"| API
    UI <-->|"3. GET /api/applications/:id/stream (SSE)"| AI
    UI -->|"4. GET /api/applications"| API
    UI -->|"5. POST /api/applications/:id/decision"| API

    API --> AI
    AI -->|"Staging (PENDING_REVIEW)"| DB
    API -->|"Approved Customer Only"| DB
```

---

## 2. Database Tables

```mermaid
erDiagram
    APPLICATIONS ||--o| COMPANY_CUSTOMERS : "approved"
    APPLICATIONS ||--|{ AUDIT_LOGS : "logs"

    APPLICATIONS {
        string applicationId
        string fullName
        string dob
        string address
        string rawDocText
        string status
        json aiReport
    }

    COMPANY_CUSTOMERS {
        string customerId
        string applicationId
        string verifiedFullName
        string verifiedAddress
        string approvedBy
    }

    AUDIT_LOGS {
        string logId
        string applicationId
        string action
        string timestamp
    }
```

---

## 3. Core APIs

1. **`POST /api/auth/login`** — Role login (`CUSTOMER` or `REVIEWER`).
2. **`POST /api/auth/register`** — Creates an account with a salted password hash.
3. **`POST /api/applications`** — Upload details + PDF/TXT (`pdf-parse` extracts text $\rightarrow$ saves to `applications`).
4. **`GET /api/applications/:id/stream`** — Live SSE stream running the 4-step ReAct loop and pausing at `PENDING_REVIEW`.
5. **`GET /api/applications`** — Loads all applications for the Reviewer Workbench.
6. **`POST /api/applications/:id/decision`** — Human approval (`APPROVED` writes customer to `company_customer_records` + `audit_logs`).
7. **`GET /api/health`** — Render health check; confirms the service and database are responding.

## 4. Deploy the full app on Render

The root `render.yaml` defines one Render web service. It builds the React frontend
and serves the generated files from Express alongside the API.

1. Push this repository to GitHub.
2. In Render, choose **New +** → **Blueprint** and connect the repository.
3. Confirm the `onboardpilot` web service and deploy the Blueprint.
4. Open the service URL. Render checks `/api/health`; the frontend and API share
   the same origin.

The Blueprint uses `USE_MOCK_AI=true` so the demo works without an LLM key. To use
the live model, set `USE_MOCK_AI=false` and add `LLM_API_KEY`, `LLM_BASE_URL`, and
an available `LLM_MODEL` in the Render environment. Never commit credentials.

Reviewer registration is protected by `REVIEWER_REGISTRATION_CODE`. The Blueprint
generates this secret; copy its value from the Render service's environment and
share it only with trusted reviewers. Customer accounts can register normally.
Sign-in requires an existing account and its password.

The free Blueprint stores SQLite data in the instance's temporary filesystem.
Applications and accounts can be lost when Render replaces or restarts the
instance. Use a persistent Render disk or managed database before using real
customer data; persistent storage may incur charges.