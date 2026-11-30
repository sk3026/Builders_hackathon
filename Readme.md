# OnboardPilot — System Architecture & API Specification

## 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client ["1. Client Layer (React 18 + Vite + Tailwind CSS)"]
        direction LR
        Login["Login\n(Customer / Reviewer)"]
        Portal["Customer Portal\n(Form + PDF Upload + Live SSE Feed)"]
        Workbench["Reviewer Workbench\n(Side-by-Side Diff + Approve/Clarify/Escalate)"]
    end

    subgraph Server ["2. API & Ingestion Layer (Node.js + Express)"]
        direction TB
        AuthAPI["POST /api/auth/login"]
        UploadAPI["POST /api/applications\n(multer + pdf-parse)"]
        StreamAPI["GET /api/applications/:id/stream\n(Server-Sent Events)"]
        QueueAPI["GET /api/applications"]
        DecisionAPI["POST /api/applications/:id/decision"]
    end

    subgraph ReAct ["3. Bounded ReAct Verification Loop (Max 4 Steps)"]
        direction TB
        Step1["Step 1: Security Fencing\n<untrusted_document> Delimiters"]
        Step2["Step 2: AI Semantic Audit\nGroq LLM (llama-3.3-70b) + Zod Schema"]
        Step3["Step 3: Deterministic Policy Check\nPure JS (age >= 18, expiry > today)"]
        Step4["Step 4: HITL Gate\nPause at PENDING_REVIEW"]
        Step1 --> Step2 --> Step3 --> Step4
    end

    subgraph Store ["4. Simulated Company Database (In-Memory Maps)"]
        direction LR
        Apps[("applications\n(Staging & Traces)")]
        Customers[("company_customers\n(Approved Company DB)")]
        Audit[("audit_logs\n(Compliance History)")]
    end

    Login -->|"Role Auth"| AuthAPI
    Portal -->|"FormData + PDF"| UploadAPI
    Portal <-->|"Live SSE Steps"| StreamAPI
    Workbench -->|"Load Queue"| QueueAPI
    Workbench -->|"Human Decision"| DecisionAPI

    UploadAPI -->|"Write PROCESSING"| Apps
    UploadAPI -->|"Log Event"| Audit
    StreamAPI -->|"Run Loop"| Step1
    Step4 -->|"Save PENDING_REVIEW"| Apps
    QueueAPI -->|"Read All"| Apps

    DecisionAPI -->|"Update Status"| Apps
    DecisionAPI -->|"Insert ONLY on APPROVED"| Customers
    DecisionAPI -->|"Log Sign-off"| Audit
```

---

## 2. Database Schema Diagram

```mermaid
erDiagram
    APPLICATIONS ||--o| COMPANY_CUSTOMERS : "promotes on human APPROVED"
    APPLICATIONS ||--|{ AUDIT_LOGS : "records lifecycle events"

    APPLICATIONS {
        string applicationId PK
        string fullName
        string dob
        string address
        string accountType
        string rawDocText
        string status
        json deterministicChecks
        json aiReport
        json reactTrace
        boolean storedInCompanyDb
        string createdAt
    }

    COMPANY_CUSTOMERS {
        string customerId PK
        string applicationId FK
        string verifiedFullName
        string verifiedDob
        string verifiedAddress
        string accountType
        string approvedBy
        string onboardedAt
    }

    AUDIT_LOGS {
        string logId PK
        string applicationId FK
        string actor
        string eventType
        string details
        string timestamp
    }
```

---

## 3. API Specification

### 1. `POST /api/auth/login`
* **Purpose:** Stateless simulated role login (`CUSTOMER` or `REVIEWER`).
* **Database Store:** None
* **Request (`application/json`):**
  ```json
  { "email": "alex.sharma@example.com", "role": "CUSTOMER" }
  ```
* **Response (`200 OK`):**
  ```json
  {
    "token": "sim-jwt-1732961001",
    "user": { "email": "alex.sharma@example.com", "role": "CUSTOMER" }
  }
  ```

### 2. `POST /api/applications`
* **Purpose:** Ingests customer details and uploaded PDF/TXT document, extracts raw text via `pdf-parse`, and creates a staging record.
* **Database Store:** Writes to `applications` and `audit_logs`
* **Request (`multipart/form-data`):** `fullName`, `dob` (`YYYY-MM-DD`), `address`, `accountType` (`"Savings Account"` | `"Checking Account"`), `document` (`.pdf` or `.txt`)
* **Response (`201 Created`):**
  ```json
  { "applicationId": "app_1732961001", "status": "PROCESSING" }
  ```

### 3. `GET /api/applications/:id/stream`
* **Purpose:** Server-Sent Events (SSE) stream executing the bounded 4-step ReAct verification loop and pausing at `PENDING_REVIEW`.
* **Database Store:** Reads and updates `applications`; appends to `audit_logs`
* **Streamed Events (`text/event-stream`):**
  * **`event: step`**
    ```json
    {
      "stepNumber": 1,
      "thought": "Isolate extracted text safely before inspection.",
      "action": "fence_untrusted_document",
      "observation": "Wrapped text inside <untrusted_document> delimiters."
    }
    ```
  * **`event: complete`**
    ```json
    {
      "applicationId": "app_1732961001",
      "status": "PENDING_REVIEW",
      "deterministicChecks": { "passed": true, "age": 28, "isDocValid": true, "issues": [] },
      "aiReport": {
        "extractedName": "Alex Sharma",
        "extractedDob": "1998-05-14",
        "extractedAddress": "12 MG Rd, Bengaluru",
        "expiryDate": "2029-12-31",
        "matchStatus": "MINOR_VARIANCE",
        "injectionDetected": false,
        "recommendation": "RECOMMEND_APPROVE",
        "customerMessage": "Document verified. Queued for final compliance approval.",
        "reviewerSummary": "Minor street abbreviation variance; all rules passed."
      }
    }
    ```

### 4. `GET /api/applications`
* **Purpose:** Fetches all submitted applications for the Compliance Reviewer Workbench queue.
* **Database Store:** Reads from `applications`
* **Response (`200 OK`):** Array of application objects including form inputs, `deterministicChecks`, `aiReport`, `reactTrace`, and `status`.

### 5. `POST /api/applications/:id/decision`
* **Purpose:** Records final human compliance sign-off. Copies verified customer data into `company_customers` **only** when `decision === "APPROVED"`.
* **Database Store:** Updates `applications`; writes to `company_customers` (if approved) and `audit_logs`
* **Request (`application/json`):**
  ```json
  {
    "decision": "APPROVED",
    "finalMessage": "Welcome aboard! Your account has been activated."
  }
  ```
* **Response (`200 OK`):**
  ```json
  {
    "applicationId": "app_1732961001",
    "status": "APPROVED",
    "storedInCompanyDb": true,
    "decidedAt": "2026-11-30T10:54:00.000Z"
  }
  ```