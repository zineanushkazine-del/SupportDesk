import { useState, type FormEvent } from "react";
import AuthLayout from "./AuthLayout";

interface RegisterFormProps {
  onSubmit: (
    name: string,
    email: string,
    password: string
  ) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export default function RegisterForm({
  onSubmit,
  loading,
  error,
}: RegisterFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit(name, email, password);
  };

  return (
    <AuthLayout
      title="Create your account"
      description="Set up your space and get support when it matters."
      footerPrompt="Already have an account?"
      footerLink="Sign in"
      footerHref="/login"
    >
      <form onSubmit={handleSubmit} className="auth-form">
        <label className="field-label" htmlFor="register-name">Full name</label>
        <div className="input-wrap">
          <svg className="field-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.7" /><path d="M4.5 20c.5-3.5 3.4-5.5 7.5-5.5s7 2 7.5 5.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          <input id="register-name" type="text" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required />
        </div>

        <label className="field-label" htmlFor="register-email">Email address</label>
        <div className="input-wrap">
          <svg className="field-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" /><path d="m4.5 7 7.5 5.5L19.5 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <input id="register-email" type="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        </div>

        <label className="field-label" htmlFor="register-password">Password</label>
        <div className="input-wrap">
          <svg className="field-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="10" width="15" height="10.5" rx="2.2" stroke="currentColor" strokeWidth="1.7" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          <input id="register-password" type="password" placeholder="At least 8 characters" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required minLength={8} />
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}

        <button type="submit" disabled={loading} className="primary-button">
          {loading ? "Creating account..." : "Create account"}
          {!loading && <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        </button>
        <p className="secure-note"><svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M9 2.5 14 4.3v3.8c0 3-2.1 5.5-5 6.6-2.9-1.1-5-3.6-5-6.6V4.3L9 2.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" /></svg>Your information is protected and secure</p>
      </form>
    </AuthLayout>
  );
}