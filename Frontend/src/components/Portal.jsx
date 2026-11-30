import { useState } from "react";
import CustomerForm from "./CustomerForm";
import Login from "./Login";
import ReviewerDashboard from "./ReviewerDashboard";

export default function Portal() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("customer");

  if (!user) {
    return <Login onLogin={setUser} />;
  }

  const isReviewer = user.role === "REVIEWER";

  function handleSignOut() {
    setUser(null);
    setActiveTab("customer");
  }

  return (
    <main className="portal-shell">
      <header className="portal-header">
        <strong className="brand-lockup">
          OnboardPilot
        </strong>

        <div className="header-account">
          <span>{user.email}</span>

          <span className="role-badge">
            {isReviewer ? "Compliance Reviewer" : "Customer"}
          </span>

          <button
            className="text-button"
            onClick={handleSignOut}
          >
            Log out
          </button>
        </div>
      </header>

      {isReviewer && (
        <nav
          className="portal-tabs"
          aria-label="Portal sections"
        >
          <button
            className={
              activeTab === "customer" ? "tab-active" : ""
            }
            onClick={() => setActiveTab("customer")}
          >
            Customer Portal
          </button>

          <button
            className={
              activeTab === "reviewer" ? "tab-active" : ""
            }
            onClick={() => setActiveTab("reviewer")}
          >
            Reviewer Workbench
          </button>
        </nav>
      )}

      {isReviewer && activeTab === "reviewer" ? (
        <ReviewerDashboard
          user={user}
          onSignOut={handleSignOut}
        />
      ) : (
        <CustomerForm
          user={user}
          onSignOut={handleSignOut}
        />
      )}
    </main>
  );
}