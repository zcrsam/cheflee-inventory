import { useMemo, useRef, useState } from 'react';
import { grid, dim, yearTotals, openingQty, BASE_YEAR, MONTHS } from '../stockMath.js';
import { num, peso, boxes, statusOf } from '../format.js';

const PAGE_SIZES = [25, 50, 100];

function DayInput({ value, disabled, tdy, label, onCommit }) {
  const ref = useRef(null);
  return (
    <td className={tdy ? 'tdy' : undefined}>
      <input
        ref={ref}
        className="ci"
        type="number"
        min="0"
        defaultValue={value || ''}
        key={value}
        disabled={disabled}
        aria-label={label}
        onBlur={() => {
          const raw = ref.current.value;
          const v = raw === '' ? 0 : parseInt(raw, 10);
          if (isNaN(v) || v < 0) { ref.current.value = value || ''; return; }
          if (v !== (value || 0)) onCommit(v);
        }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </td>
  );
}

export default function Stocks({
  pack, store, storeLabel, isAdmin,
  year, setYear, month, setMonth, mode, setMode,
  search, setSearch, cat, setCat, page, setPage, pageSize, setPageSize,
  onCellCommit, onAddItem, onRemoveItem, onSwitchStore, onBackToDash,
}) {
  const { items = [], cells = {} } = pack || {};
  const [err, setErr] = useState('');
  const [armedDel, setArmedDel] = useState(null);
  const [form, setForm] = useState({ name: '', sku: '', unit: 'pc', cat: '', price: '', min: '10', open: '0', ppb: '1' });
  const [formErr, setFormErr] = useState('');
  const cellsRef = useRef(cells);
  cellsRef.current = cells;

  const now = new Date();
  const cy = now.getFullYear(), cm = now.getMonth(), td = now.getDate();
  const n = dim(year, month);
  const ymax = Math.max(BASE_YEAR, cy) + 1;
  const years = [];
  for (let y = BASE_YEAR; y <= ymax; y++) years.push(y);
  const cats = useMemo(() => [...new Set(items.map((i) => i.cat))].sort(), [items]);

  const ydMap = useMemo(() => {
    const m = new Map();
    items.forEach((it) => m.set(it.id, yearTotals(it, cells, year)));
    return m;
  }, [items, cells, year]);

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => (!cat || it.cat === cat) && (!q || it.name.toLowerCase().includes(q)));
  }, [items, search, cat]);

  const agg = useMemo(() => {
    const T = Array(31).fill(0);
    let gi = 0, go = 0, gc = 0;
    visibleItems.forEach((it) => {
      const yd = ydMap.get(it.id);
      const inp = grid(it, 'in', year, month, cells);
      const outp = grid(it, 'out', year, month, cells);
      const ti = inp.slice(0, n).reduce((a, b) => a + b, 0);
      const to = outp.slice(0, n).reduce((a, b) => a + b, 0);
      const cl = openingQty(it, yd, year, month) + ti - to;
      const cur = mode === 'in' ? inp : outp;
      for (let d = 0; d < n; d++) T[d] += cur[d] || 0;
      gi += ti; go += to; gc += cl;
    });
    return { T, gi, go, gc };
  }, [visibleItems, ydMap, cells, year, month, mode, n]);

  const pageCount = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const curPage = Math.min(page, pageCount);
  const pageItems = visibleItems.slice((curPage - 1) * pageSize, curPage * pageSize);

  const canEdit = (d) => isAdmin || (year === cy && month === cm && d === td);
  const isT = (d) => year === cy && month === cm && d === td;

  const commit = async (it, d, v) => {
    setErr('');
    const arr = grid(it, mode, year, month, cellsRef.current);
    arr[d - 1] = v;
    try {
      await onCellCommit(it.id, mode, year, month, arr);
    } catch (e) {
      setErr(e.message);
    }
  };

  const addItem = async (e) => {
    e.preventDefault();
    setFormErr('');
    const f = {
      store, name: form.name.trim(), sku: form.sku.trim(), unit: form.unit.trim() || 'pc',
      cat: form.cat.trim(), price: parseFloat(form.price) || 0,
      min: parseInt(form.min, 10), ppb: Math.max(1, parseInt(form.ppb, 10) || 1),
      open: parseInt(form.open, 10),
    };
    if (!f.name || !f.sku || !f.cat) { setFormErr('Fill in the item name, SKU, and category.'); return; }
    if (isNaN(f.min) || f.min < 0 || isNaN(f.open) || f.open < 0) { setFormErr('Enter a valid alert level and opening stock.'); return; }
    try {
      await onAddItem(f);
      setForm({ name: '', sku: '', unit: 'pc', cat: '', price: '', min: '10', open: '0', ppb: '1' });
    } catch (ex) { setFormErr(ex.message); }
  };

  const removeItem = async (it) => {
    if (armedDel !== it.id) { setArmedDel(it.id); return; }
    setArmedDel(null);
    try { await onRemoveItem(it.id); } catch (ex) { setErr(ex.message); }
  };

  const cols = 40 + (isAdmin ? 1 : 0);

  return (
    <section className="view" id="stocks">
      <div className="head">
        <div>
          <h2 id="stt">Stocks · {storeLabel}</h2>
          <span className="muted" id="ssub">
            Daily inventory for {MONTHS[month]} {year}.{' '}
            {isAdmin
              ? 'Admins can edit any day, including days the cashier missed. '
              : `You can edit today’s column only (${MONTHS[cm]} ${td}, ${cy}). `}
            {month === 0 && year > BASE_YEAR
              ? `Opening stock is carried over from December ${year - 1}.`
              : month === 0
                ? 'Opening stock is the stock at the start of the year.'
                : 'Opening stock is carried over from the previous month.'}
          </span>
        </div>
        <div className="hr">
          <label className="muted inl">Year
            <select id="syear" value={year} onChange={(e) => setYear(+e.target.value)}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
          <label className="muted inl">Month
            <select id="smonth" value={month} onChange={(e) => setMonth(+e.target.value)}>
              {MONTHS.map((m, i) => <option key={m} value={i}>{m} {year}</option>)}
            </select>
          </label>
          <div className="seg">
            <button className="tab" aria-current={mode === 'out'} onClick={() => setMode('out')}>Stock out (sold)</button>
            <button className="tab" aria-current={mode === 'in'} onClick={() => setMode('in')}>Stock in (received)</button>
          </div>
          {onBackToDash && <button className="btn" onClick={onBackToDash}>Back to dashboard</button>}
          <button className="btn" onClick={onSwitchStore}>Switch store</button>
        </div>
      </div>
      <div className="hr">
        <input id="sq" placeholder="Search item" aria-label="Search item" style={{ maxWidth: 260 }}
          value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <select id="scat" aria-label="Category" value={cat} onChange={(e) => { setCat(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>
      <div className="err" id="serr" role="alert">{err}</div>
      <div className="card">
        <div className="tbl dayt">
          <table id="stab">
            <thead>
              <tr>
                <th>Item</th><th>Unit</th><th>Price</th><th>Unit/box</th><th>Opening</th>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <th key={d} className={isT(d) ? 'tdy' : undefined}>{d}</th>
                ))}
                <th>Total in</th><th>Total out</th><th>Closing quantity</th><th>Box + quantity</th>
                {isAdmin && <th></th>}
              </tr>
            </thead>
            <tbody>
              {(() => {
                let lastCat = null;
                return pageItems.map((it) => {
                  const catChanged = it.cat !== lastCat;
                  lastCat = it.cat;
                  const yd = ydMap.get(it.id);
                  const opening = openingQty(it, yd, year, month);
                  const inp = grid(it, 'in', year, month, cells);
                  const outp = grid(it, 'out', year, month, cells);
                  const ti = inp.slice(0, n).reduce((a, b) => a + b, 0);
                  const to = outp.slice(0, n).reduce((a, b) => a + b, 0);
                  const cl = opening + ti - to;
                  return (
                    <ItemRows key={it.id} it={it} catChanged={catChanged}
                      cat={it.cat} cols={cols} n={n} inp={inp} outp={outp} opening={opening} ti={ti} to={to} cl={cl}
                      year={year} month={month} mode={mode} cells={cells} isT={isT} canEdit={canEdit}
                      isAdmin={isAdmin} armedDel={armedDel} statusOf={statusOf}
                      onCommit={commit} onRemove={removeItem} />
                  );
                });
              })()}
              {!pageItems.length && (
                <tr><td className="muted" colSpan={cols}>No items match this filter.</td></tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td><td></td><td></td><td></td><td></td>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  d > n ? <td key={d} className="na"></td> : <td key={d} id={'ft' + d}>{num(agg.T[d - 1])}</td>
                ))}
                <td id="fti">{num(agg.gi)}</td><td id="fto">{num(agg.go)}</td><td id="fcl">{num(agg.gc)}</td>
                <td></td>{isAdmin && <td></td>}
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="hr stock-pagination" id="stockPagination" role="navigation" aria-label="Stock list pagination">
          <label className="muted inl" htmlFor="stockPageSize">Rows per page
            <select id="stockPageSize" value={pageSize} onChange={(e) => { setPageSize(+e.target.value); setPage(1); }}>
              {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <span className="muted page-info" id="stockPageInfo" role="status" aria-live="polite">
            {visibleItems.length
              ? `Showing ${num((curPage - 1) * pageSize + 1)}-${num(Math.min(curPage * pageSize, visibleItems.length))} of ${num(visibleItems.length)} items`
              : 'Showing 0 items'}
          </span>
          <button className="btn sm" type="button" disabled={curPage === 1} onClick={() => setPage(curPage - 1)}>Previous</button>
          <button className="btn sm" type="button" disabled={curPage >= pageCount} onClick={() => setPage(curPage + 1)}>Next</button>
        </div>
      </div>
      {isAdmin && (
        <div className="card" id="addcard">
          <h3>Add item</h3>
          <form className="uform" onSubmit={addItem}>
            <div><label htmlFor="an">Item name</label><input id="an" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label htmlFor="as">SKU</label><input id="as" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
            <div><label htmlFor="au">Unit</label><input id="au" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></div>
            <div><label htmlFor="ac">Category</label>
              <input id="ac" list="cl" value={form.cat} onChange={(e) => setForm({ ...form, cat: e.target.value })} />
              <datalist id="cl">{cats.map((c) => <option key={c} value={c} />)}</datalist>
            </div>
            <div><label htmlFor="ap">Price (₱, optional)</label><input id="ap" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></div>
            <div><label htmlFor="am">Alert level</label><input id="am" type="number" min="0" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value })} /></div>
            <div><label htmlFor="ao">Opening stock</label><input id="ao" type="number" min="0" value={form.open} onChange={(e) => setForm({ ...form, open: e.target.value })} /></div>
            <div><label htmlFor="ab">Pieces per box</label><input id="ab" type="number" min="1" value={form.ppb} onChange={(e) => setForm({ ...form, ppb: e.target.value })} /></div>
            <button className="btn pri" type="submit">Add item</button>
          </form>
          <div className="err" id="aerr" role="alert">{formErr}</div>
        </div>
      )}
    </section>
  );
}

function ItemRows({ it, catChanged, cat, cols, n, inp, outp, opening, ti, to, cl, year, month, mode, cells, isT, canEdit, isAdmin, armedDel, statusOf, onCommit, onRemove }) {
  const cur = mode === 'in' ? inp : outp;
  return (
    <>
      {catChanged && <tr><td className="cat" colSpan={cols}><span>{cat}</span></td></tr>}
      <tr>
        <td>{it.name}</td>
        <td>{it.unit || 'pc'}</td>
        <td>{peso(it.price)}</td>
        <td>{it.hasBox === false ? '—' : it.ppb}</td>
        <td>{num(opening)}</td>
        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => {
          if (d > n) return <td key={d} className="na"></td>;
          const editable = canEdit(d);
          const disabled = !editable;
          return (
            <DayInput key={d} value={cur[d - 1]} disabled={disabled} tdy={isT(d)}
              label={`${it.name}, day ${d}`}
              onCommit={(v) => onCommit(it, d, v)} />
          );
        })}
        <td id={'ti' + it.id}>{num(ti)}</td>
        <td id={'to' + it.id}>{num(to)}</td>
        <td id={'cl' + it.id} className={'num ' + statusOf(it, cl)[0]}>{num(cl)}</td>
        <td id={'bx' + it.id}>{boxes(cl, it.ppb, it.unit, it.hasBox)}</td>
        {isAdmin && (
          <td>
            <button className="btn sm" data-delitem={it.id}
              onClick={() => onRemove(it)}>
              {armedDel === it.id ? 'Confirm remove' : 'Remove'}
            </button>
          </td>
        )}
      </tr>
    </>
  );
}
