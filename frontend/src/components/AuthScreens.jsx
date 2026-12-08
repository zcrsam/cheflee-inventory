import { useState } from 'react';
import { api } from '../api.js';
import landingPhoto from '../landingpage-photo.png';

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
        <img className="landing-photo" src={landingPhoto} alt="LKG MART — Chef Lee Korean Grocery" />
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
        <b className="logo brand-text header-logo">LKG MART — Chef Lee Korean Grocery</b>
        <button className="btn" onClick={onBack}>Back</button>
      </div>
      <div className="card auth">
        <img className="auth-photo" src={landingPhoto} alt="LKG MART" />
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
      <div className="nav"><b className="logo brand-text header-logo">LKG MART — Chef Lee Korean Grocery</b></div>
      <div className="card auth setup-card">
        <img className="auth-photo" src={landingPhoto} alt="LKG MART" />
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
