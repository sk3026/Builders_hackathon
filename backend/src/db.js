import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = dirname(fileURLToPath(import.meta.url));
const dataDirectory = resolve(currentDirectory, "../data");
const configuredDatabasePath = process.env.SQLITE_DB_PATH;
const databasePath =
  configuredDatabasePath === ":memory:"
    ? ":memory:"
    : configuredDatabasePath
      ? resolve(process.cwd(), configuredDatabasePath)
      : resolve(dataDirectory, "onboardpilot.sqlite");

if (databasePath !== ":memory:") {
  mkdirSync(dirname(databasePath), { recursive: true });
}

const db = new Database(databasePath);

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL CHECK (role IN ('CUSTOMER', 'REVIEWER')),
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS applications (
    id TEXT PRIMARY KEY,
    customer_email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    dob TEXT NOT NULL,
    address TEXT NOT NULL,
    account_type TEXT NOT NULL,
    document_name TEXT NOT NULL,
    raw_document_text TEXT NOT NULL,
    status TEXT NOT NULL,
    stored_in_company_db INTEGER NOT NULL DEFAULT 0
      CHECK (stored_in_company_db IN (0, 1)),
    verification_json TEXT,
    verification_error TEXT,
    final_message TEXT,
    previous_application_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    decided_at TEXT,
    FOREIGN KEY (previous_application_id) REFERENCES applications(id)
  );

  CREATE TABLE IF NOT EXISTS company_customer_records (
    customer_email TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    dob TEXT NOT NULL,
    address TEXT NOT NULL,
    account_type TEXT NOT NULL,
    source_application_id TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (source_application_id) REFERENCES applications(id)
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    application_id TEXT NOT NULL,
    action TEXT NOT NULL,
    details_json TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    FOREIGN KEY (application_id) REFERENCES applications(id)
  );

  CREATE INDEX IF NOT EXISTS idx_applications_created_at
    ON applications(created_at);

  CREATE INDEX IF NOT EXISTS idx_audit_logs_application_id
    ON audit_logs(application_id);
`);

export default db;