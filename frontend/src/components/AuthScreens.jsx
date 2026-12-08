import { useState } from 'react';
import { api } from '../api.js';
import landingPhoto from '../landingpage-photo.png';

const BRAND = 'LKG MART — Legazpi Korean Grocery';

const LANDING_CSS = `
body:has(#front), html:has(#front) { background: #ffffff; color-scheme: light; }
#front .landing {
  min-height: 100vh; display: grid; place-items: center; padding: 24px;
  background: #ffffff; color: #111827;
}
#front .landing .hero {
  width: min(520px, 100%); background: #ffffff; border: 1px solid #eceef1;
  border-radius: 28px; padding: 48px 36px 44px; text-align: center;
  box-shadow: 0 1px 2px rgba(16,24,40,.04), 0 24px 60px -20px rgba(16,24,40,.14);
}
#front .landing .landing-photo {
  display: block; width: min(100%, 340px); height: auto; margin: 0 auto 28px;
  border-radius: 0; background: transparent; box-shadow: none;
}
#front .landing .eyebrow {
  display: block; color: #8a90a0; letter-spacing: .2em; font-weight: 600; font-size: .72rem;
}
#front .landing .hero h1 { color: #111827; }
#front .landing .hero p {
  color: #5b6272; font-size: 1.02rem; line-height: 1.6; max-width: 40ch; margin: 16px auto 32px;
}
#front .landing .hr { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
#front .landing .btn {
  min-width: 180px; padding: 14px 28px; border-radius: 999px; border: 1px solid #e2e5ea;
  background: #ffffff; color: #111827; cursor: pointer; font-weight: 600; font-size: 1rem;
  transition: transform .15s ease, box-shadow .15s ease, background .15s ease;
}
#front .landing .btn.pri {
  background: #111827; color: #ffffff; border-color: #111827;
  box-shadow: 0 8px 20px -8px rgba(17,24,39,.45);
}
#front .landing .btn:hover { transform: translateY(-1px); }
#front .landing .btn.pri:hover { background: #1f2937; }
#front .landing .btn:focus-visible { outline: 3px solid #e03a2f; outline-offset: 3px; }
@media (max-width: 480px) {
  #front .landing .hero { padding: 32px 22px 30px; border-radius: 22px; }
}
`;

export function LandingStyles() {
  return <style>{LANDING_CSS}</style>;
}

function PasswordField({ id, value, onChange, autoComplete, minLength, required, disabled }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-field">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete} minLength={minLength} required={required} disabled={disabled} />
      <button className="btn sm password-toggle" type="button" onClick={() => setShow(!show)} disabled={disabled}
        aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
    </div>
  );
}

export function Landing({ onLogin }) {
  return (
    <section id="front"><div className="pw landing">
      <div className="hero">
        <img className="landing-photo" src={landingPhoto} alt={BRAND} />
        <span className="eyebrow">INVENTORY MANAGEMENT SYSTEM</span>
        <p>Simple inventory management for our store. Track stock, deliveries, and daily counts across all branches.</p>
        <div className="hr"><button className="btn pri" onClick={onLogin}>Log in</button></div>
      </div>
    </div></section>
  );
}

export function Login({ onLogin, onSetup, onBack }) {
  const [role, setRole] = useState('admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    const user = username.trim().toLowerCase();
    if (!user || !password) { setErr('Enter your username and password.'); return; }
    setBusy(true);
    try {
      const res = await api.login({ username: user, password });
      if (res.user.role !== role) {
        setErr(`That is a ${res.user.role} account. Choose ${res.user.role === 'admin' ? 'Admin' : 'Cashier'} above.`);
        return;
      }
      await onLogin(res);
      setPassword('');
    } catch (ex) {
      setErr(ex.message || 'Wrong username or password. Please try again.');
    } finally { setBusy(false); }
  };

  return (
    <section id="authv"><div className="pw">
      <div className="nav">
        <b className="logo brand-text header-logo">{BRAND}</b>
        <button className="btn" onClick={onBack}>Back</button>
      </div>
      <div className="card auth">
        <img className="auth-photo" src={landingPhoto} alt={BRAND} />
        <h2>Welcome back</h2>
        <p className="muted auth-sub">{role === 'admin' ? 'Admin' : 'Cashier'} access to the inventory system</p>
        <div className="seg auth-seg">
          <button className="tab" aria-current={role === 'admin'} onClick={() => setRole('admin')}>Admin</button>
          <button className="tab" aria-current={role === 'cashier'} onClick={() => setRole('cashier')}>Cashier</button>
        </div>
        <form onSubmit={submit}>
          <label htmlFor="lu">Username</label>
          <input id="lu" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" disabled={busy} placeholder="Enter your username" />
          <label htmlFor="lp">Password</label>
          <PasswordField id="lp" value={password} onChange={setPassword} autoComplete="current-password" disabled={busy} />
          <div className="err" role="alert">{err}</div>
          <button className="btn pri auth-submit" type="submit" disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        <div className="auth-alt">
          <span>New here?</span>
          <button className="link" type="button" onClick={onSetup}>Create account</button>
        </div>
      </div>
    </div></section>
  );
}

export function Setup({ onDone, onBack }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    const n = name.trim(), u = username.trim().toLowerCase(), p = password;
    if (!n) { setErr('Enter your full name.'); return; }
    if (!/^[a-z0-9._-]{3,}$/.test(u)) { setErr('Username needs at least 3 characters: letters, numbers, dot, dash, or underscore.'); return; }
    if (p.length < 8) { setErr('Password must be at least 8 characters.'); return; }
    if (p !== confirm) { setErr('The passwords do not match.'); return; }
    setBusy(true);
    try {
      const res = await api.setup({ full_name: n, username: u, password: p });
      await onDone(res);
      setPassword(''); setConfirm('');
    } catch (ex) {
      setErr(ex.message || 'Could not create the account.');
    } finally { setBusy(false); }
  };

  return (
    <section id="setup"><div className="pw">
      <div className="nav"><b className="logo brand-text header-logo">{BRAND}</b></div>
      <div className="card auth setup-card">
        <img className="auth-photo" src={landingPhoto} alt={BRAND} />
        <h2>Create account</h2>
        <p className="muted auth-sub">Set up the first Admin account for the inventory system</p>
        <form onSubmit={submit}>
          <label htmlFor="setupName">Full name</label>
          <input id="setupName" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required disabled={busy} />
          <label htmlFor="setupUser">Username</label>
          <input id="setupUser" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required disabled={busy} />
          <label htmlFor="setupPass">Password (at least 8 characters)</label>
          <PasswordField id="setupPass" value={password} onChange={setPassword} autoComplete="new-password" minLength={8} required disabled={busy} />
          <label htmlFor="setupConfirm">Confirm password</label>
          <PasswordField id="setupConfirm" value={confirm} onChange={setConfirm} autoComplete="new-password" minLength={8} required disabled={busy} />
          <div className="err" role="alert">{err}</div>
          <button className="btn pri auth-submit" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create account'}
          </button>
          <div className="auth-alt">
            <span>Already have an account?</span>
            <button className="link" type="button" onClick={onBack}>Back to log in</button>
          </div>
        </form>
      </div>
    </div></section>
  );
}