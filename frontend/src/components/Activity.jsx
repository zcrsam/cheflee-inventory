import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { fmtDateTime, num } from '../format.js';

const LABELS = {
  stock_entry_updated: 'Stock entry updated',
  delivery_added: 'Delivery added',
  delivery_edited: 'Delivery edited',
  delivery_deleted: 'Delivery deleted',
  item_added: 'Item added',
  item_removed: 'Item removed',
};

export default function Activity({ stores }) {
  const [records, setRecords] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setErr('');
    api.activity().then(setRecords).catch((e) => { setErr(e.message); setRecords([]); });
  }, []);

  useEffect(load, [load]);

  return (
    <section className="view" id="activity">
      <div className="head">
        <div><h2>Activity log</h2>
          <span className="muted">Recent inventory changes and the account that made them.</span></div>
        <button className="btn sm" type="button" onClick={load}>Refresh</button>
      </div>
      <div className="card">
        <p className="muted" id="activityStatus" role="status" aria-live="polite">
          {err ? `Could not load activity log: ${err}` : records === null ? 'Loading activity…' : 'Showing the latest 200 shared activity records.'}
        </p>
        <div className="tbl">
          <table id="activityTable">
            {records && records.length ? (
              <>
                <thead><tr>
                  <th>Date and time</th><th className="l">User</th><th>Role</th>
                  <th className="l">Action</th><th className="l">Store</th><th className="l">Item</th><th className="l">Details</th>
                </tr></thead>
                <tbody>
                  {records.map((r, i) => {
                    const quantity = r.quantity_after === null || r.quantity_after === undefined
                      ? '—' : `${num(r.quantity_before || 0)} → ${num(r.quantity_after)} ${r.item_unit || 'pc'}`;
                    let detail = r.entry_type ? `Stock ${r.entry_type === 'in' ? 'in' : 'out'} · ` : '';
                    detail += quantity;
                    if (r.activity_date) detail += ' · ' + r.activity_date;
                    if (r.details) detail += ' · ' + r.details;
                    return (
                      <tr key={i}>
                        <td>{fmtDateTime(r.created_at)}</td>
                        <td className="l">{(r.actor_name || 'Unknown user')} ({r.actor_username || '—'})</td>
                        <td>{r.actor_role || '—'}</td>
                        <td className="l">{LABELS[r.action] || r.action || 'Activity'}</td>
                        <td className="l">{stores[r.store_key] || r.store_key || '—'}</td>
                        <td className="l">{r.item_name || '—'}</td>
                        <td className="l">{detail}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </>
            ) : records && !records.length ? (
              <tbody><tr><td className="muted">No activity recorded yet.</td></tr></tbody>
            ) : null}
          </table>
        </div>
      </div>
    </section>
  );
}
