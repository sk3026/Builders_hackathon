function normalizeText(value) {
  return String(value ?? "").trim().toLowerCase();
}

function getName(formData) {
  return (
    formData.fullName ??
    formData.name ??
    [formData.firstName, formData.middleName, formData.lastName]
      .filter(Boolean)
      .join(" ")
  );
}

function getAddress(formData) {
  const address =
    formData.address ??
    formData.homeAddress ??
    formData.residentialAddress ??
    formData.mailingAddress;

  if (typeof address === "string") {
    return address.trim();
  }
  if (address && typeof address === "object") {
    return [
      address.street,
      address.city,
      address.state,
      address.postalCode ?? address.zip,
    ]
      .filter(Boolean)
      .join(", ");
  }
  return "";
}

function getExpiryFailure(expiryDate) {
  // If no expiry was extracted, there is no date available to evaluate.
  if (!expiryDate) {
    return null;
  }

  const dateText = String(expiryDate).trim();
  // Require ISO date-only format so ambiguous locale-specific dates fail closed.
  const parsedDate = new Date(`${dateText}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dateText) ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== dateText
  ) {
    return `The ID expiry date "${dateText}" could not be verified.`;
  }

  // Compare calendar dates in UTC to avoid host timezone affecting the result.
  const today = new Date();
  const todayUtc = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );

  if (parsedDate < todayUtc) {
    return `The ID document expired on ${dateText}.`;
  }
  return null;
}

export function runDeterministicChecks(formData = {}, aiReport) {
  if (!aiReport || typeof aiReport !== "object") {
    throw new TypeError("An AI report is required for deterministic checks.");
  }

  const checks = [];
  const expiryFailure = getExpiryFailure(aiReport.expiryDate);
  checks.push({
    name: "document_not_expired",
    passed: !expiryFailure,
    reason: expiryFailure ?? "The ID document is not expired.",
  });

  // Semantic comparison is produced by the AI report; this rule enforces its mismatch outcome.
  const matchPassed = aiReport.matchStatus !== "MISMATCH";
  checks.push({
    name: "document_matches_application",
    passed: matchPassed,
    reason: matchPassed
      ? "The document details match the application."
      : "The document details do not match the application; clarification is required.",
  });

  const dob = formData.dateOfBirth ?? formData.dob ?? formData.birthDate;
  const identityDetailsPresent =
    Boolean(normalizeText(getName(formData))) &&
    Boolean(normalizeText(dob)) &&
    Boolean(normalizeText(getAddress(formData)));
  checks.push({
    name: "application_has_identity_details",
    passed: identityDetailsPresent,
    reason: identityDetailsPresent
      ? "The application contains the required identity details."
      : "The application is missing the applicant's name, date of birth, or address.",
  });

  // Checks are ordered by priority, making the customer-facing reason predictable.
  const failedChecks = checks.filter((check) => !check.passed);
  return {
    passed: failedChecks.length === 0,
    checks,
    failureReason: failedChecks[0]?.reason ?? null,
  };
}
