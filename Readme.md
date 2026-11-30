# OnboardPilot — Architecture & APIs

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

## 3. Five Core APIs

1. **`POST /api/auth/login`** — Role login (`CUSTOMER` or `REVIEWER`).
2. **`POST /api/applications`** — Upload details + PDF/TXT (`pdf-parse` extracts text $\rightarrow$ saves to `applications`).
3. **`GET /api/applications/:id/stream`** — Live SSE stream running the 4-step ReAct loop and pausing at `PENDING_REVIEW`.
4. **`GET /api/applications`** — Loads all applications for the Reviewer Workbench.
5. **`POST /api/applications/:id/decision`** — Human approval (`APPROVED` writes customer to `company_customers` + `audit_logs`).