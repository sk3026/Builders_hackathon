const applications = new Map();

export function getApplication(applicationId) {
  return applications.get(applicationId) ?? null;
}

export function saveApplication(application) {
  if (!application || typeof application.id !== "string" || !application.id.trim()) {
    throw new TypeError("An application with a non-empty string id is required.");
  }

  applications.set(application.id, application);
  return application;
}

export function updateApplication(applicationId, updates) {
  const application = getApplication(applicationId);
  if (!application) {
    return null;
  }
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new TypeError("Application updates must be an object.");
  }

  const updatedApplication = { ...application, ...updates, id: applicationId };
  applications.set(applicationId, updatedApplication);
  return updatedApplication;
}

export function clearApplications() {
  applications.clear();
}
