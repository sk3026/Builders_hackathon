import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { registerUser } from '../services/api'
import '../styles/registeration.css'

export default function Registration() {
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [role, setRole] = useState("CUSTOMER")
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setStatus('')

    const formData = new FormData(event.currentTarget)

    if (formData.get('password') !== formData.get('confirmPassword')) {
      setError('Passwords do not match.')
      return
    }
    setLoading(true)

    try {
      const account = await registerUser({
        fullName: formData.get('fullName'),
        email: formData.get('email'),
        role,
        password: formData.get('password'),
        reviewerRegistrationCode: formData.get('reviewerRegistrationCode'),
      })
      setStatus('Account created successfully.')
      window.setTimeout(() => navigate('/login'), 500)
      void account
    } catch (requestError) {
      setError(requestError.message || 'Unable to create your account.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="registration-page">
      <section className="registration-intro" aria-label="About OnboardPilot">
        <a className="brand" href="/" aria-label="OnboardPilot home">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <path d="M16 3 27 7v8c0 7.1-4.7 12.2-11 14C9.7 27.2 5 22.1 5 15V7l11-4Z" />
            <path d="m11.5 15.5 3 3 6-7" />
          </svg>
          <span>OnboardPilot</span>
        </a>

        <div className="intro-copy">
          <p className="eyebrow">WELCOME TO ONBOARDPILOT</p>
          <h1>A simpler start to secure banking.</h1>
          <p className="intro-description">
            Create your account, then complete your onboarding securely in the
            customer portal.
          </p>

          <ul className="benefit-list">
            <li>Secure customer onboarding</li>
            <li>AI-assisted document verification</li>
            <li>Human-reviewed decisions</li>
          </ul>
        </div>

        <p className="intro-footer">
          Your application is reviewed by a compliance team.
        </p>
      </section>

      <section className="registration-panel">
        <div className="registration-card">
          <h2>Create your account</h2>
          <p className="form-description">
            Enter your details to get started with OnboardPilot.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="fullName">Full name</label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                placeholder="Enter your full name"
                autoComplete="name"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="field">
  <label htmlFor="role">I am a</label>
  <select
    id="role"
    name="role"
    value={role}
    onChange={(event) => setRole(event.target.value)}
    required
  >
    <option value="CUSTOMER">Customer</option>
    <option value="REVIEWER">Employee (Compliance Reviewer)</option>
  </select>
</div>

            {role === "REVIEWER" && (
              <div className="field">
                <label htmlFor="reviewerRegistrationCode">Reviewer invite code</label>
                <input
                  id="reviewerRegistrationCode"
                  name="reviewerRegistrationCode"
                  type="password"
                  autoComplete="off"
                  required
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-input">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Create a password"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  className="password-toggle"
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <span className="field-hint">Use at least 8 characters.</span>
            </div>

            <div className="field">
              <label htmlFor="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </div>

            <label className="terms">
              <input type="checkbox" name="terms" required />
              <span>
                I agree to the <a href="/terms">Terms of Service</a> and{' '}
                <a href="/privacy">Privacy Policy</a>.
              </span>
            </label>

            {error && (
              <p className="form-message form-error" role="alert">
                {error}
              </p>
            )}
            {status && (
              <p className="form-message form-success" role="status">
                {status}
              </p>
            )}

            <button className="submit-button" type="submit" disabled={loading}>
              {loading ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="signin-prompt">
            Already have an account? <a href="/login">Sign in</a>
          </p>
        </div>
      </section>
    </main>
  )
}