import { useState } from "react";
import { Link } from "react-router-dom";
import { loginUser } from "../services/api";

const demoAccounts = [
  {
    email: "alex.sharma@example.com",
    role: "CUSTOMER",
    label: "Quick Login as Customer (alex.sharma@example.com)",
  },
  {
    email: "reviewer.priya@example.com",
    role: "REVIEWER",
    label: "Quick Login as Compliance Reviewer (reviewer.priya@example.com)",
  },
];

export default function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("CUSTOMER");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function signIn(nextEmail = email, nextRole = role, nextPassword = "") {
    setError("");

    const normalizedEmail = nextEmail.trim().toLowerCase();
    const isDemoLogin =
      (normalizedEmail === "alex.sharma@example.com" &&
        nextRole === "CUSTOMER") ||
      (normalizedEmail === "reviewer.priya@example.com" &&
        nextRole === "REVIEWER");

    if (import.meta.env.DEV && isDemoLogin) {
      onLogin({
        email: normalizedEmail,
        role: nextRole,
      });
      return;
    }

    // Normal backend login for other users
    setLoading(true);

    try {
      const response = await loginUser(nextEmail, nextRole);
      if(!response?.user){
        throw new Error('The login endpoint returned an invalid response.')
      }
      onLogin({
        ...response.user,token: response.token
      });
    } catch (requestError) {
      setError(
        requestError.message || "Unable to sign in. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    signIn(email, role, password);
  }

  return (
    <main className="portal-shell login-shell">
      <section className="login-card">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            O
          </span>
          <span>OnboardPilot</span>
        </div>

        <p className="eyebrow">CUSTOMER ONBOARDING PORTAL</p>

        <h1>Welcome aboard.</h1>

        <p className="muted">
          Sign in to submit your details or review an application.
        </p>

        <form className="portal-form" onSubmit={handleSubmit}>
          <label htmlFor="login-email">Email address</label>

          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <label htmlFor="login-role">I am a</label>

          <select
            id="login-role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="CUSTOMER">Customer</option>
            <option value="REVIEWER">Compliance reviewer</option>
          </select>

          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="button button-primary button-wide"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Continue"}
          </button>
        </form>

        <p className="registration-prompt">
          Don&apos;t have an account? <Link to="/register">Register</Link>
        </p>

        <div className="quick-login">
          <p className="quick-login-title">
            Jump into a live demo
          </p>

          {demoAccounts.map((account) => (
            <button
              className="button button-quiet button-wide"
              type="button"
              key={account.role}
              disabled={loading}
              onClick={() => {
                setEmail(account.email);
                setRole(account.role);
                signIn(account.email, account.role);
              }}
            >
              {account.label}
            </button>
          ))}
        </div>

        <p className="demo-note">
          Demo accounts use synthetic data only.
        </p>
      </section>
    </main>
  );
}