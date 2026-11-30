import db from "../db.js";

const selectApplication = db.prepare(`
  SELECT *
  FROM applications
  WHERE id = ?
`);

const upsertApplication = db.prepare(`
  INSERT INTO applications (
    id,
    customer_email,
    full_name,
    dob,
    address,
    account_type,
    document_name,
    raw_document_text,
    status,
    stored_in_company_db,
    verification_json,
    verification_error,
    final_message,
    previous_application_id,
    created_at,
    updated_at,
    decided_at
  ) VALUES (
    @id,
    @customerEmail,
    @fullName,
    @dob,
    @address,
    @accountType,
    @documentName,
    @rawDocText,
    @status,
    @storedInCompanyDb,
    @verificationJson,
    @verificationError,
    @finalMessage,
    @previousApplicationId,
    @createdAt,
    @updatedAt,
    @decidedAt
  )
  ON CONFLICT(id) DO UPDATE SET
    customer_email = excluded.customer_email,
    full_name = excluded.full_name,
    dob = excluded.dob,
    address = excluded.address,
    account_type = excluded.account_type,
    document_name = excluded.document_name,
    raw_document_text = excluded.raw_document_text,
    status = excluded.status,
    stored_in_company_db = excluded.stored_in_company_db,
    verification_json = excluded.verification_json,
    verification_error = excluded.verification_error,
    final_message = excluded.final_message,
    previous_application_id = excluded.previous_application_id,
    created_at = excluded.created_at,
    updated_at = excluded.updated_at,
    decided_at = excluded.decided_at
`);

function mapRow(row) {
  if (!row) {
    return null;
  }

  const verificationResult = row.verification_json
    ? JSON.parse(row.verification_json)
    : null;
  const formData = {
    customerEmail: row.customer_email,
    fullName: row.full_name,
    dateOfBirth: row.dob,
    address: row.address,
    accountType: row.account_type,
  };

  return {
    id: row.id,
    customerEmail: row.customer_email,
    fullName: row.full_name,
    dob: row.dob,
    address: row.address,
    accountType: row.account_type,
    documentName: row.document_name,
    rawDocText: row.raw_document_text,
    formData,
    status: row.status,
    storedInCompanyDb: Boolean(row.stored_in_company_db),
    verificationResult,
    verificationError: row.verification_error,
    finalMessage: row.final_message,
    previousApplicationId: row.previous_application_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    decidedAt: row.decided_at,
  };
}

function toDatabaseRecord(application) {
  const formData = application.formData ?? {};
  const values = {
    id: application.id,
    customerEmail:
      application.customerEmail ?? formData.customerEmail ?? formData.email,
    fullName:
      application.fullName ??
      formData.fullName ??
      formData.name,
    dob: application.dob ?? formData.dateOfBirth ?? formData.dob,
    address: application.address ?? formData.address,
    accountType: application.accountType ?? formData.accountType,
    documentName: application.documentName,
    rawDocText: application.rawDocText ?? application.rawDocumentText,
    status: application.status ?? "SUBMITTED",
    storedInCompanyDb: application.storedInCompanyDb ? 1 : 0,
    verificationJson: application.verificationResult
      ? JSON.stringify(application.verificationResult)
      : null,
    verificationError: application.verificationError ?? null,
    finalMessage:
      application.finalMessage ??
      application.verificationResult?.aiReport?.customerMessage ??
      null,
    previousApplicationId: application.previousApplicationId ?? null,
    createdAt: application.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    decidedAt: application.decidedAt ?? null,
  };

  const requiredFields = [
    "id",
    "customerEmail",
    "fullName",
    "dob",
    "address",
    "accountType",
    "documentName",
    "rawDocText",
    "status",
  ];
  for (const field of requiredFields) {
    if (typeof values[field] !== "string" || !values[field].trim()) {
      throw new TypeError(`Application field "${field}" is required.`);
    }
  }

  return values;
}

export function getApplication(applicationId) {
  return mapRow(selectApplication.get(applicationId));
}

export function saveApplication(application) {
  if (!application || typeof application !== "object") {
    throw new TypeError("An application object is required.");
  }

  const values = toDatabaseRecord(application);
  upsertApplication.run(values);
  return getApplication(values.id);
}

export function updateApplication(applicationId, updates) {
  const application = getApplication(applicationId);
  if (!application) {
    return null;
  }
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new TypeError("Application updates must be an object.");
  }

  return saveApplication({ ...application, ...updates, id: applicationId });
}

export function clearApplications() {
  const clearRelatedRecords = db.transaction(() => {
    db.prepare("DELETE FROM audit_logs").run();
    db.prepare("DELETE FROM company_customer_records").run();
    db.prepare("DELETE FROM applications").run();
  });
  clearRelatedRecords();
}
