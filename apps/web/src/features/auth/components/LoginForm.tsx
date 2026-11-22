import { useState, type FormEvent } from "react";
import AuthLayout from "./AuthLayout";

interface LoginFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export default function LoginForm({
  onSubmit,
  loading,
  error,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit(email, password);
  };

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to pick up right where you left off."
      footerPrompt="New to SupportDesk?"
      footerLink="Create an account"
      footerHref="/register"
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <label className="field-label" htmlFor="login-email">Email address</label>
        <div className="input-wrap">
          <svg className="field-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" /><path d="m4.5 7 7.5 5.5L19.5 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <input id="login-email" type="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </div>

        <div className="field-heading">
          <label className="field-label" htmlFor="login-password">Password</label>
        </div>
        <div className="input-wrap">
          <svg className="field-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" stroke="currentColor" strokeWidth="1.7" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          <input id="login-password" type="password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" disabled={loading} className="primary-button">
          {loading ? "Signing in..." : "Sign in"}
          {!loading && <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
        <p className="secure-note"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.5 14 4.3v3.8c0 3-2.1 5.5-5 6.6-2.9-1.1-5-3.6-5-6.6V4.3L9 2.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>Your information is protected and secure</p>
      </form>
    </AuthLayout>
  );
}