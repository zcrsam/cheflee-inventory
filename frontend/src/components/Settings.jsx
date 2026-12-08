import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { fmtDateTime } from '../format.js';
import { readAutoBackup } from '../autoBackup.js';

function PasswordField({ id, value, onChange }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password-field">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete="new-password" />
      <button className="btn sm password-toggle" type="button" onClick={() => setShow(!show)}
        aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
    </div>
  );
}

export default function Settings({ me, onLogout, onDataChanged }) {
  const isAdmin = me.role === 'admin';
  const [users, setUsers] = useState(null);
  const [userErr, setUserErr] = useState('');
  const [userStatus, setUserStatus] = useState('');
  const [form, setForm] = useState({ name: '', username: '', password: '', role: 'cashier' });
  const [reset, setReset] = useState(null); // {id, username}
  const [resetPass, setResetPass] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [armedDel, setArmedDel] = useState(null);
  const [backupStatus, setBackupStatus] = useState('');
  const fileRef = useRef(null);

  const loadUsers = () => {
    api.users().then(setUsers).catch((e) => setUserStatus('Could not load account records: ' + e.message));
  };
  useEffect(() => { if (isAdmin) loadUsers(); }, [isAdmin]);

  const addUser = async (e) => {
    e.preventDefault();
    setUserErr('');
    const n = form.name.trim(), u = form.username.trim().toLowerCase(), p = form.password;
    if (!n || !u || !p) { setUserErr('Fill in the name, username, and password.'); return; }
    if (!/^[a-z0-9._-]{3,}$/.test(u)) { setUserErr('Username needs at least 3 characters: letters, numbers, dot, dash, or underscore.'); return; }
    if (p.length < 6) { setUserErr('Password must be at least 6 characters.'); return; }
    try {
      await api.createUser({ full_name: n, username: u, password: p, role: form.role });
      setForm({ name: '', username: '', password: '', role: 'cashier' });
      loadUsers();
    } catch (ex) { setUserErr(ex.message); }
  };

  const removeUser = async (u) => {
    if (armedDel !== u.id) { setArmedDel(u.id); return; }
    setArmedDel(null);
    try { await api.deleteUser(u.id); loadUsers(); }
    catch (ex) { setUserStatus('Could not remove the account: ' + ex.message); }
  };

  const saveReset = async (e) => {
    e.preventDefault();
    setResetErr('');
    if (resetPass.length < 6) { setResetErr('Password must be at least 6 characters.'); return; }
    if (resetPass !== resetConfirm) { setResetErr('The passwords do not match.'); return; }
    try {
      await api.resetPassword(reset.id, resetPass);
      setReset(null); setResetPass(''); setResetConfirm('');
      setUserStatus(`Password reset for ${reset.username}. Give them the new password directly.`);
      loadUsers();
    } catch (ex) { setResetErr(ex.message); }
  };

  const backup = async () => {
    setBackupStatus('Preparing backup…');
    try {
      const data = await api.backup();
      const d = new Date();
      const name = `lkg-inventory-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
      const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupStatus('Backup downloaded as ' + name + '.');
    } catch (ex) { setBackupStatus('Backup failed: ' + ex.message); }
  };

  const restore = (file) => {
    const reader = new FileReader();
    reader.onload = async () => {
      let backup;
      try { backup = JSON.parse(reader.result); } catch { setBackupStatus('That file is not valid JSON.'); return; }
      if (!backup || (backup.app !== 'lkg-inventory' && backup.app !== 'walk-in-inventory') || !backup.stores) {
        setBackupStatus('That file is not an inventory backup.'); return;
      }
      if (!window.confirm('Restore this backup? It will replace ALL current inventory data (items, stock entries and deliveries). Account profiles will not change.')) return;
      try {
        setBackupStatus('Restoring…');
        await api.restore(backup);
        setBackupStatus('Backup restored. Reloading…');
        setTimeout(() => { onDataChanged(); }, 400);
      } catch (ex) { setBackupStatus('Restore failed: ' + ex.message); }
    };
    reader.readAsText(file);
  };

  return (
    <section className="view" id="settings">
      <div className="head">
        <div><h2>Settings</h2>
          <span className="muted">Manage account access and saved inventory data.</span></div>
      </div>
      {isAdmin && (
        <>
          <div className="card">
            <h3>Data backup and restore</h3>
            <p className="muted">Inventory data is stored in the shared database. Save a copy or restore a previous backup.
              {(() => { const b = readAutoBackup(); return b ? ` Auto-backup on this device: ${fmtDateTime(b.savedAt)}.` : ' Auto-backup starts after your first data load.'; })()}
            </p>
            <div className="hr">
              <button className="btn" type="button" onClick={backup}>Backup data</button>
              <button className="btn" type="button" onClick={() => fileRef.current?.click()}>Restore backup</button>
              <input ref={fileRef} type="file" accept=".json,application/json" className="hidden"
                onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) restore(f); }} />
            </div>
            <p id="backupStatus" className="muted" role="status" aria-live="polite">{backupStatus}</p>
          </div>
          <div className="head"><div><h3>Account registration</h3>
            <span className="muted">Add admin or cashier accounts.</span></div></div>
          <div className="card">
            <h3>Add account</h3>
            <form className="uform" onSubmit={addUser}>
              <div><label htmlFor="un">Full name</label>
                <input id="un" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><label htmlFor="uu">Username</label>
                <input id="uu" autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
              <div><label htmlFor="up">Password</label>
                <PasswordField id="up" value={form.password} onChange={(v) => setForm({ ...form, password: v })} /></div>
              <div><label htmlFor="ur">Role</label>
                <select id="ur" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="cashier">Cashier</option>
                  <option value="admin">Admin</option>
                </select></div>
              <button className="btn pri" type="submit">Create account</button>
            </form>
            <div className="err" id="uerr" role="alert">{userErr}</div>
          </div>
          <div className="card">
            <h3>Accounts</h3>
            <div className="tbl">
              <table id="utab">
                {users && users.length ? (
                  <>
                    <thead><tr>
                      <th>Name</th><th className="l">Username</th><th className="l">Role</th>
                      <th className="l">Created by</th><th className="l">Created at</th><th>Actions</th>
                    </tr></thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td>{u.name}</td><td className="l">{u.user}</td>
                          <td className="l"><span className="tag">{u.role}</span></td>
                          <td className="l">{u.createdByName || 'Initial setup'}</td>
                          <td className="l">{u.createdAt ? fmtDateTime(u.createdAt) : '—'}</td>
                          <td>
                            <button className="btn sm" onClick={() => { setReset({ id: u.id, username: u.user }); setResetPass(''); setResetConfirm(''); setResetErr(''); }}>
                              Reset password</button>{' '}
                            {u.user !== me.user && (
                              <button className="btn sm" data-del onClick={() => removeUser(u)}>
                                {armedDel === u.id ? 'Confirm remove' : 'Remove'}</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </>
                ) : (
                  <tbody><tr><td className="muted">{users ? 'No accounts.' : 'Loading…'}</td></tr></tbody>
                )}
              </table>
            </div>
            <p id="userStatus" className="muted" role="status" aria-live="polite">{userStatus}</p>
          </div>
        </>
      )}
      <div className="card"><h3>Session</h3>
        <button className="btn" type="button" id="settingsLogout" onClick={onLogout}>Log out</button></div>
      {reset && (
        <dialog className="reset-dialog" open>
          <form onSubmit={saveReset}>
            <h3>Reset account password</h3>
            <p className="muted">Set a new password for <b>{reset.username}</b>. The old password cannot be viewed.</p>
            <label htmlFor="resetPass">New password</label>
            <PasswordField id="resetPass" value={resetPass} onChange={setResetPass} />
            <label htmlFor="resetConfirm">Confirm new password</label>
            <PasswordField id="resetConfirm" value={resetConfirm} onChange={setResetConfirm} />
            <div className="err" role="alert">{resetErr}</div>
            <div className="hr">
              <button className="btn" type="button" onClick={() => setReset(null)}>Cancel</button>
              <button className="btn pri" type="submit">Save password</button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}
