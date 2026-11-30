import { useEffect, useState } from "react";
import { fetchApplications } from "../services/api";
import CustomerForm from "./CustomerForm";
import Login from "./Login";

const demoApplications = [
  {
    applicationId: "DEMO-1001",
    fullName: "Alex Sharma",
    email: "alex.sharma@example.com",
    status: "Pending review",
  },
  {
    applicationId: "DEMO-1002",
    fullName: "Maya Iyer",
    email: "maya.iyer@example.com",
    status: "Pending review",
  },
];

function ReviewerDashboard({ user, onSignOut }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [usingDemoData, setUsingDemoData] = useState(false);

  useEffect(() => {
    let active = true;

    fetchApplications()
      .then((response) => {
        const items = Array.isArray(response)
          ? response
          : response?.applications;

        if (!Array.isArray(items)) {
          throw new Error(
            "The applications response has an unexpected format."
          );
        }

        if (active) setApplications(items);
      })
      .catch((requestError) => {
        if (
          active &&
          import.meta.env.DEV &&
          requestError instanceof TypeError
        ) {
          setApplications(demoApplications);
          setUsingDemoData(true);
        } else if (active) {
          setError(
            requestError.message || "Unable to load applications."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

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
        <div className="section-heading">
          <p className="eyebrow">COMPLIANCE REVIEW</p>
          <h1>Applications</h1>
          <p className="muted">
            Review customer onboarding submissions.
          </p>
        </div>

        {loading && (
          <p className="muted" role="status">
            Loading applications...
          </p>
        )}

        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}

        {usingDemoData && (
          <p className="notice notice-info" role="status">
            The API is unreachable. Showing synthetic demo applications.
          </p>
        )}

        {!loading && !error && applications.length === 0 && (
          <p className="muted">
            There are no applications to review yet.
          </p>
        )}

        {!loading && !error && applications.length > 0 && (
          <div className="application-list">
            {applications.map((application, index) => {
              const id =
                application.applicationId ??
                application.application_id ??
                application.id ??
                index;

              return (
                <article className="application-row" key={id}>
                  <div>
                    <strong>
                      {application.fullName ??
                        application.full_name ??
                        "Customer application"}
                    </strong>

                    <p>
                      {application.email ??
                        application.address ??
                        `Application ${id}`}
                    </p>
                  </div>

                  <span className="application-status">
                    {application.status ??
                      application.recommendation ??
                      "Pending review"}
                  </span>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function Portal() {
  const [user, setUser] = useState(null);

  if (user?.role === "CUSTOMER") {
    return (
      <CustomerForm
        user={user}
        onSignOut={() => setUser(null)}
      />
    );
  }

  if (user?.role === "REVIEWER") {
    return (
      <ReviewerDashboard
        user={user}
        onSignOut={() => setUser(null)}
      />
    );
  }

  return <Login onLogin={setUser} />;
}