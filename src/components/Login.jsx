import React, { useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, ArrowRight, ShieldCheck, CircleAlert, LoaderCircle } from 'lucide-react';
import logo from '../assets/brandorra-logo.jpeg';
import banner from '../assets/brandorra-banner.png';

export default function Login({ onLogin, loading = false, error = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [validationError, setValidationError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setValidationError('');

    if (!email.trim() || !password) {
      setValidationError('Please enter your email address and password.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setValidationError('Please enter a valid email address.');
      return;
    }

    onLogin(email.trim(), password);
  };

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-visual-overlay"></div>
        <div className="login-visual-content">
          <img src={banner} alt="Brandorra Digital" className="login-banner" />
          <div className="login-visual-copy">
            <span className="login-eyebrow">ONE PLATFORM. COMPLETE CONTROL.</span>
            <h1>Ideas into impact.<br />Operations into growth.</h1>
            <p>Your central workspace for clients, campaigns, people and business operations.</p>
          </div>
          <div className="login-visual-footer">
            <ShieldCheck size={17} />
            <span>Secure access to your business workspace</span>
          </div>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <img src={logo} alt="Brandorra Digital logo" className="login-logo" />

          <div className="login-heading">
            <span className="login-eyebrow">WELCOME BACK</span>
            <h2>Sign in to Brandorra</h2>
            <p>Enter your account credentials to access your workspace.</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="login-email">Email address</label>
            <div className="login-input-wrap">
              <Mail size={18} />
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@company.com"
                autoComplete="username"
                disabled={loading}
                required
              />
            </div>

            <label htmlFor="login-password">Password</label>
            <div className="login-input-wrap">
              <LockKeyhole size={18} />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                disabled={loading}
                required
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={loading}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {(validationError || error) && (
              <div className="login-error" role="alert">
                <CircleAlert size={17} />
                <span>{validationError || error}</span>
              </div>
            )}

            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? (
                <><LoaderCircle size={18} className="login-spinner" /> Signing in...</>
              ) : (
                <>Sign in to workspace <ArrowRight size={18} /></>
              )}
            </button>
          </form>

          <div className="login-security-note">
            <LockKeyhole size={15} />
            <span>Your session is protected by secure authentication.</span>
          </div>

          <p className="login-copyright">© 2026 Brandorra Digital. All rights reserved.</p>
        </div>
      </section>
    </main>
  );
}
