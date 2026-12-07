import { useEffect, useMemo, useState } from 'react';
import { todayISO, num } from '../format.js';

export default function Deliveries({ stores, me, getPack, ensureStore, onCreate, onUpdate, onDelete }) {
  const [targetStore, setTargetStore] = useState(null);
  const [itemId, setItemId] = useState('');
  const [qty, setQty] = useState('');
  const [err, setErr] = useState('');
  const [status, setStatus] = useState('');
  const [edit, setEdit] = useState(null); // {id, itemId, quantity}

  const st = targetStore || Object.keys(stores)[0] || 'w1';
  const pack = getPack(st);
  const items = pack?.items || [];
  const deliveries = pack?.deliveries || [];

  useEffect(() => { ensureStore(st); }, [st]); // eslint-disable-line react-hooks/exhaustive-deps

  const canManage = (r) => me && (me.role === 'admin' || r.byUser === me.user);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setStatus('');
    if (!itemId) { setErr('Choose an item from the selected store.'); return; }
    const quantity = Number(qty);
    if (!Number.isSafeInteger(quantity) || quantity < 1) { setErr('Enter a whole quantity of at least 1.'); return; }
    try {
      await onCreate({ store: st, item_id: +itemId, quantity, date: todayISO() });
      setQty(''); setItemId('');
      setStatus(`${quantity} ${items.find((i) => i.id === +itemId)?.unit || 'pc'} added to ${stores[st] || st} stock.`);
    } catch (ex) { setErr(ex.message); }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    setErr('');
    const quantity = Number(edit.quantity);
    if (!edit.itemId) { setErr('Choose an item from the selected store.'); return; }
    if (!Number.isSafeInteger(quantity) || quantity < 1) { setErr('Enter a whole quantity of at least 1.'); return; }
    try {
      await onUpdate(edit.id, { item_id: +edit.itemId, quantity }, st);
      setEdit(null);
      setStatus('Delivery updated and stock-in adjusted.');
    } catch (ex) { setErr(ex.message); }
  };

  const remove = async (r) => {
    if (!window.confirm(`Delete this delivery of ${r.itemName}? Its quantity will also be removed from stock-in.`)) return;
    try { await onDelete(r.id, st); setStatus('Delivery deleted and its quantity removed from stock-in.'); }
    catch (ex) { setErr(ex.message); }
  };

  return (
    <section className="view" id="deliveries">
      <div className="head">
        <div><h2>Deliveries</h2>
          <span className="muted">Record received items. Quantities are added to today's stock-in.</span></div>
      </div>
      <div className="card">
        <h3>Record delivery</h3>
        <form className="uform" onSubmit={submit}>
          <div><label htmlFor="deliveryStore">Store</label>
            <select id="deliveryStore" value={st} onChange={(e) => setTargetStore(e.target.value)} required>
              {Object.entries(stores).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <div><label htmlFor="deliveryDate">Delivery date</label>
            <input id="deliveryDate" type="date" value={todayISO()} readOnly required />
          </div>
          <div><label htmlFor="deliveryItem">Delivered item</label>
            <select id="deliveryItem" value={itemId} onChange={(e) => setItemId(e.target.value)} required>
              <option value="">Choose an item</option>
              {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
            </select>
          </div>
          <div><label htmlFor="deliveryQty">Quantity</label>
            <input id="deliveryQty" type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} required />
          </div>
          <button className="btn pri" type="submit">Add delivery</button>
        </form>
        <div className="err" id="deliveryErr" role="alert">{err}</div>
        <p className="muted" id="deliveryStatus" role="status" aria-live="polite">{status}</p>
      </div>
      <div className="card">
        <h3>Delivery history</h3>
        <div className="tbl">
          <table id="deliveryTable">
            {deliveries.length ? (
              <>
                <thead><tr>
                  <th>Date</th><th className="l">Item</th><th>Quantity</th><th className="l">Received by</th><th>Actions</th>
                </tr></thead>
                <tbody>
                  {deliveries.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date}</td><td className="l">{r.itemName}</td>
                      <td>{num(r.quantity)} {r.unit || 'pc'}</td><td className="l">{r.by}</td>
                      <td>
                        {canManage(r) ? (
                          <>
                            <button className="btn sm" onClick={() => setEdit({ id: r.id, itemId: String(r.itemId), quantity: r.quantity })}>Edit</button>{' '}
                            <button className="btn sm" onClick={() => remove(r)}>Delete</button>
                          </>
                        ) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </>
            ) : (
              <tbody><tr><td className="muted" colSpan={5}>No deliveries recorded for {stores[st] || st}.</td></tr></tbody>
            )}
          </table>
        </div>
      </div>
      {edit && (
        <dialog className="reset-dialog" open>
          <form onSubmit={saveEdit}>
            <h3>Edit delivery</h3>
            <p className="muted">Delivery date: {deliveries.find((d) => d.id === edit.id)?.date} (date cannot be changed)</p>
            <label htmlFor="editDeliveryItem">Delivered item</label>
            <select id="editDeliveryItem" value={edit.itemId} onChange={(e) => setEdit({ ...edit, itemId: e.target.value })} required>
              <option value="">Choose an item</option>
              {items.map((it) => <option key={it.id} value={it.id}>{it.name}</option>)}
            </select>
            <label htmlFor="editDeliveryQty">Quantity</label>
            <input id="editDeliveryQty" type="number" min="1" step="1" value={edit.quantity}
              onChange={(e) => setEdit({ ...edit, quantity: e.target.value })} required />
            <div className="err" role="alert">{err}</div>
            <div className="hr">
              <button className="btn" type="button" onClick={() => setEdit(null)}>Cancel</button>
              <button className="btn pri" type="submit">Save changes</button>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}
