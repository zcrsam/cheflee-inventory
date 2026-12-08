import { useMemo, useState } from 'react';
import { yearTotals, endQty, BASE_YEAR, MONTHS } from '../stockMath.js';
import { num, peso, boxes, statusOf } from '../format.js';

export default function Dashboard({ pack, storeLabel, year, setYear, period, setPeriod, onGoStocks, onPrint }) {
  const [rfilter, setRfilter] = useState('');
  const { items = [], cells = {} } = pack || {};

  const rows = useMemo(() => {
    const from = period === 'all' ? 0 : +period;
    const to = period === 'all' ? 11 : +period;
    return items.map((it) => {
      const yd = yearTotals(it, cells, year);
      const q = endQty(it, yd, year, to);
      let i = 0, o = 0;
      for (let m = from; m <= to; m++) { i += yd.inn[m]; o += yd.out[m]; }
      return { it, yd, q, i, o, v: q * (it.price || 0) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, cells, year, period]);

  const from = period === 'all' ? 0 : +period;
  const to = period === 'all' ? 11 : +period;
  const all = period === 'all';

  const units = rows.reduce((a, r) => a + r.q, 0);
  const value = rows.reduce((a, r) => a + r.v, 0);
  const ins = rows.reduce((a, r) => a + r.i, 0);
  const outs = rows.reduce((a, r) => a + r.o, 0);
  const low = rows.filter((r) => r.q <= r.it.min).length;
  const hasPrice = items.some((it) => it.price > 0);
  const bx = rows.reduce((a, r) => a + r.q / (r.it.ppb || 1), 0);

  const tin = MONTHS.map((_, m) => rows.reduce((a, r) => a + r.yd.inn[m], 0));
  const tout = MONTHS.map((_, m) => rows.reduce((a, r) => a + r.yd.out[m], 0));
  const mx = Math.max(...tin, ...tout, 1);

  const lowList = rows.filter((r) => r.q <= r.it.min)
    .sort((a, b) => (a.q <= 0) - (b.q <= 0) || a.q - b.q);

  const rr = rows.filter((r) => (rfilter === 'has' ? r.q > 0 : rfilter === 'low' ? r.q <= r.it.min : true));

  const exportCsv = () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Item', 'Category', 'Unit', 'Price', 'Unit/box', 'Remaining quantity', 'Box + quantity', 'Status'].join(',')];
    rr.forEach((r) => {
      const s = statusOf(r.it, r.q);
      lines.push([r.it.name, r.it.cat, r.it.unit || 'pc', r.it.price ?? '',
        r.it.hasBox === false ? '' : r.it.ppb, r.q,
        boxes(r.q, r.it.ppb, r.it.unit, r.it.hasBox), s[1]].map(esc).join(','));
    });
    const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `remaining-stocks-${storeLabel}-${MONTHS[to]}-${year}.csv`.replace(/\s+/g, '-').toLowerCase();
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const cats = {};
  rows.forEach((r) => { cats[r.it.cat] = (cats[r.it.cat] || 0) + r.q; });
  const cm = Math.max(...Object.values(cats), 1);

  const asof = (all ? `Full year. Stock levels are as of end of December ${year}.` : `${MONTHS[to]} ${year}. Stock levels are as of end of ${MONTHS[to]}.`)
    + (year > BASE_YEAR ? ` Opening stock is carried over from December ${year - 1}.` : '');

  return (
    <section className="view" id="dash">
      <div className="stats" id="stats">
        {[['Total items', items.length], ['Units in stock', num(units)],
          hasPrice ? ['Stock value', peso(value)] : ['Boxes in stock', num(Math.round(bx * 10) / 10)],
          ['Low or out of stock', low]]
          .map((s, k) => (
            <div className={'stat' + (k === 3 && low ? ' warn' : '')} key={s[0]}>
              <b>{s[1]}</b><span>{s[0]}</span>
            </div>
          ))}
      </div>
      <div className="cols">
        <div className="card"><h3>Stock in vs stock out by month</h3>
          <div id="chart">
            <div className="legend">
              <span><b className="bi"></b>Stock in</span>
              <span><b className="bo"></b>Stock out</span>
            </div>
            <div className="chart">
              {MONTHS.map((m, i) => (
                <div className={'mc' + (!all && i === to ? ' sel' : '')} key={m}
                  title={`${m}: ${num(tin[i])} in, ${num(tout[i])} out`}>
                  <div className="pair">
                    <i className="bi" style={{ height: (tin[i] / mx * 130) + 'px' }}></i>
                    <i className="bo" style={{ height: (tout[i] / mx * 130) + 'px' }}></i>
                  </div>
                  {m}
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="card"><h3>Needs restocking</h3>
          <ul className="list" id="lowl">
            {lowList.slice(0, 10).map((r) => {
              const s = statusOf(r.it, r.q);
              return <li key={r.it.id}><span>{r.it.name}</span>
                <span className={'tag ' + s[0]}>{r.q <= 0 ? 'Out of stock' : r.q + ' left'}</span></li>;
            })}
            {!lowList.length && <li className="muted">All stock levels are healthy.</li>}
            {lowList.length > 10 && <li className="muted">+{lowList.length - 10} more items. Open Stocks to see them all.</li>}
          </ul>
          <button className="btn" onClick={onGoStocks} style={{ marginTop: 12 }}>View in Stocks</button>
        </div>
      </div>
      <div className="card" id="remainingCard">
        <div className="head" style={{ marginBottom: 12 }}>
          <div>
            <h3 id="rmt" style={{ marginBottom: 4 }}>Remaining stocks · {storeLabel} · {MONTHS[to]} {year}</h3>
            <span className="muted" id="rms">
              {(all ? 'Stock left at the end of the year (December). ' : `Stock left at the end of ${MONTHS[to]}. `)}
              Change the month with the Period selector above.
            </span>
          </div>
          <div className="hr">
            <label className="muted inl">Show
              <select id="rfilter" value={rfilter} onChange={(e) => setRfilter(e.target.value)}>
                <option value="">All items</option>
                <option value="has">Items with stock</option>
                <option value="low">Low or out of stock</option>
              </select>
            </label>
            <button className="btn sm" type="button" onClick={exportCsv} disabled={!rr.length}>Export CSV</button>
          </div>
        </div>
        <div className="tbl rm">
          <table id="rmtab">
            {rr.length ? (
              <>
                <thead><tr>
                  <th>Item</th><th>Unit</th><th>Price</th><th>Unit/box</th>
                  <th>Remaining quantity</th><th>Box + quantity</th><th className="l">Status</th>
                </tr></thead>
                <tbody>
                  {(() => {
                    let lc = null; const tp = rr.reduce((a, r) => a + r.q, 0);
                    return rr.map((r) => {
                      const s = statusOf(r.it, r.q);
                      const catRow = r.it.cat !== lc ? (lc = r.it.cat,
                        <tr key={'c' + r.it.id}><td className="cat" colSpan={7}>{r.it.cat}</td></tr>) : null;
                      return [catRow,
                        <tr key={r.it.id}>
                          <td>{r.it.name}</td><td>{r.it.unit || 'pc'}</td><td>{peso(r.it.price)}</td>
                          <td>{r.it.hasBox === false ? '—' : r.it.ppb}</td><td>{num(r.q)}</td>
                          <td>{boxes(r.q, r.it.ppb, r.it.unit, r.it.hasBox)}</td>
                          <td className="l"><span className={'tag ' + s[0]}>{s[1]}</span></td>
                        </tr>];
                    });
                  })()}
                </tbody>
                <tfoot><tr>
                  <td>Total{rfilter ? ' (shown)' : ''}</td><td></td><td></td><td></td>
                  <td>{num(rr.reduce((a, r) => a + r.q, 0))}</td><td></td><td></td>
                </tr></tfoot>
              </>
            ) : (
              <tbody><tr><td className="muted" colSpan={7}>No items match this filter.</td></tr></tbody>
            )}
          </table>
        </div>
      </div>
      <div className="card"><h3>Stock by category</h3>
        <div id="cats">
          {Object.keys(cats).length ? Object.keys(cats).map((k) => (
            <div className="bar" key={k}>
              <span>{k}</span>
              <i style={{ width: (cats[k] / cm * 100) + '%' }}></i>
              <b>{num(cats[k])}</b>
            </div>
          )) : <p className="muted">No items yet.</p>}
        </div>
      </div>
    </section>
  );
}
