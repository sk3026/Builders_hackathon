import { useRef, useState } from "react";
import { submitApplication } from "../services/api";
import ReActFeed from "./ReActFeed";

const sampleCustomer = {
  fullName: "Alex Sharma",
  dob: "1998-05-14",
};

export default function CustomerForm({ user, onSignOut }) {
  const [form, setForm] = useState({
    ...sampleCustomer,
    address:'',
    accountType: "Savings Account",
  });

  const [document, setDocument] = useState(null);
  const [applicationId, setApplicationId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInput = useRef(null);

  function updateField(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!document) {
  setError('Please attach a PDF or TXT document.')
  return
}
    setLoading(true);

    const formData = new FormData();

    Object.entries(form).forEach(([key, value]) =>
      formData.append(key, value)
    );

    formData.append("document", document);

    try {
      const result = await submitApplication(formData, user?.token);

      const id =
        result?.applicationId ??
        result?.application_id ??
        result?.id;

      if (id === undefined || id === null) {
        throw new Error(
          "The server did not return an application ID."
        );
      }

      setApplicationId(String(id));
    } catch (requestError) {
      setError(
        requestError.message ||
          "Unable to submit your application. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function startOver() {
    setApplicationId("");
    setError("");
    setDocument(null);

    if (fileInput.current) fileInput.current.value = "";
  }

  return (
    <main className="portal-shell">
      <header className="portal-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            O
          </span>
          <span>OnboardPilot</span>
        </div>

        <div className="header-account">
          <span>{user?.email}</span>

          <button
            className="text-button"
            type="button"
            onClick={onSignOut}
          >
            Sign out
          </button>
        </div>
      </header>

      <section className="content-card">
        {applicationId ? (
          <>
            <div className="section-heading">
              <p className="eyebrow">
                APPLICATION {applicationId}
              </p>

              <h1>Verification in progress</h1>

              <p className="muted">
                We’re checking your details and supporting document.
              </p>
            </div>

            <ReActFeed
              key={applicationId}
              applicationId={applicationId}
              onRestart={startOver}
            />
          </>
        ) : (
          <>
            <div className="section-heading">
              <p className="eyebrow">YOUR APPLICATION</p>

              <h1>Let’s get you started.</h1>

              <p className="muted">
                Add your details and upload a document for verification.
              </p>
            </div>

            <button
              className="sample-button"
              type="button"
              onClick={() =>
                setForm((current) => ({
                  ...current,
                  ...sampleCustomer,
                }))
              }
            >
              Fill Sample Customer Data
            </button>

            <form
              className="portal-form customer-form"
              onSubmit={handleSubmit}
            >
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="fullName">Full name</label>

                  <input
                    id="fullName"
                    name="fullName"
                    value={form.fullName}
                    onChange={updateField}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="dob">Date of birth</label>

                  <input
                    id="dob"
                    name="dob"
                    type="date"
                    value={form.dob}
                    onChange={updateField}
                    required
                  />
                </div>
                <div className="field">
  <label htmlFor="address">Residential address</label>
  <textarea
    id="address"
    name="address"
    rows={3}
    value={form.address}
    onChange={updateField}
    placeholder="Enter your full residential address"
    required
  />
</div>
              </div>

              <div className="field">
                <label htmlFor="accountType">Account type</label>

                <select
                  id="accountType"
                  name="accountType"
                  value={form.accountType}
                  onChange={updateField}
                >
                  <option>Savings Account</option>
                  <option>Checking Account</option>
                </select>
              </div>

              <div className="field">
                <label htmlFor="document">Identity document</label>

                <label className="dropzone" htmlFor="document">
                  <span className="upload-icon" aria-hidden="true">
                    ↑
                  </span>

                  <span>
                    {document
                      ? document.name
                      : "Choose a PDF or TXT file"}
                  </span>

                  <small>Click to browse · PDF or TXT</small>

                  <input
                    ref={fileInput}
                    id="document"
                    type="file"
                    accept=".pdf,.txt,application/pdf,text/plain"
                    onChange={(event) =>
                      setDocument(event.target.files?.[0] ?? null)
                    }
                    required={!document}
                  />
                </label>
              </div>

              {error && (
                <p className="notice notice-error" role="alert">
                  {error}
                </p>
              )}

              <button
                className="button button-primary button-wide"
                type="submit"
                disabled={loading || !document}
              >
                {loading
                  ? "Submitting application..."
                  : "Submit for verification"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}