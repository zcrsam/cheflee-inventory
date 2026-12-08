import { useMemo, useState } from 'react';
import { yearTotals, endQty, BASE_YEAR, MONTHS } from '../stockMath.js';
import { num, peso, boxes, statusOf } from '../format.js';

const DASH_CSS = `
#dash .group {
  background: #fff !important; border: 1px solid var(--line) !important; border-radius: 24px !important; padding: 24px !important;
  box-shadow: 0 1px 2px rgba(16,24,40,.04) !important; margin-bottom: 20px !important;
}
#dash .group-head { display: flex !important; justify-content: space-between !important; align-items: baseline !important; flex-wrap: wrap !important; gap: 8px !important; margin-bottom: 18px !important; }
#dash .group-head h3 { margin: 0 !important; font-size: 1.15rem !important; font-weight: 800 !important; letter-spacing: -.02em !important; color: var(--ink) !important; }
#dash .group-head span { font-size: .88rem !important; color: var(--muted) !important; }

#dash .stats { display: grid !important; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)) !important; gap: 12px !important; margin-bottom: 16px !important; }
#dash .stat {
  display: flex !important; flex-direction: column-reverse !important; gap: 8px !important; text-align: left !important;
  background: var(--soft) !important; border: 1px solid var(--line) !important; border-radius: 16px !important; padding: 18px 20px !important; box-shadow: none !important;
}
#dash .stat b { font-size: 1.9rem !important; font-weight: 800 !important; letter-spacing: -.03em !important; line-height: 1 !important; color: var(--ink) !important; }
#dash .stat span { font-size: .88rem !important; font-weight: 500 !important; color: var(--muted) !important; text-transform: none !important; letter-spacing: 0 !important; }
#dash .stat.warn { background: #fff5f4 !important; border-color: #f6d2cf !important; }
#dash .stat.warn b { color: #c62d23 !important; }

#dash .ov-grid { display: grid !important; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) !important; gap: 16px !important; align-items: start !important; }
#dash .ov-left { display: flex !important; flex-direction: column !important; gap: 16px !important; min-width: 0 !important; }
#dash .panel { background: #fff !important; border: 1px solid var(--line) !important; border-radius: 16px !important; padding: 20px !important; min-width: 0 !important; }
#dash .panel h4 { margin: 0 0 14px !important; font-size: .98rem !important; font-weight: 700 !important; color: var(--ink) !important; }

#dash .legend { display: flex !important; gap: 18px !important; margin-bottom: 12px !important; font-size: .85rem !important; color: var(--muted) !important; }
#dash .legend span { display: inline-flex !important; align-items: center !important; gap: 6px !important; }
#dash .legend b { display: inline-block !important; width: 10px !important; height: 10px !important; border-radius: 3px !important; }
#dash .bi { background: #111827 !important; }
#dash .bo { background: #e03a2f !important; }
#dash .chart { display: flex !important; align-items: flex-end !important; gap: 6px !important; height: 160px !important; border-bottom: 1px solid var(--line) !important; }
#dash .mc {
  flex: 1 !important; height: 100% !important; display: flex !important; flex-direction: column !important; justify-content: flex-end !important; align-items: center !important;
  gap: 8px !important; font-size: .78rem !important; color: var(--muted) !important; padding-bottom: 8px !important;
}
#dash .mc.sel { color: var(--ink) !important; font-weight: 700 !important; }
#dash .pair { display: flex !important; align-items: flex-end !important; gap: 3px !important; height: 110px !important; }
#dash .pair i { display: block !important; width: 10px !important; min-height: 3px !important; border-radius: 5px 5px 2px 2px !important; }
#dash .empty-note {
  display: flex !important; align-items: center !important; justify-content: center !important; text-align: center !important; min-height: 120px !important;
  border: 1px dashed var(--line) !important; border-radius: 12px !important; padding: 16px !important; color: var(--muted) !important; font-size: .9rem !important; background: var(--soft) !important;
}

#dash .list { list-style: none !important; margin: 0 !important; padding: 0 !important; max-height: 440px !important; overflow-y: auto !important; }
#dash .list li {
  display: flex !important; justify-content: space-between !important; align-items: center !important; gap: 12px !important;
  padding: 11px 0 !important; border-bottom: 1px solid var(--line) !important; font-size: .93rem !important;
}
#dash .list li:last-child { border-bottom: 0 !important; }
#dash .tag { border-radius: 999px !important; padding: 4px 10px !important; font-weight: 600 !important; font-size: .8rem !important; white-space: nowrap !important; }

#dash .bar { display: grid !important; grid-template-columns: 150px 1fr 56px !important; align-items: center !important; gap: 12px !important; padding: 6px 0 !important; font-size: .9rem !important; }
#dash .bar span { overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }
#dash .bar i { display: block !important; height: 10px !important; border-radius: 999px !important; background: linear-gradient(90deg, #111827, #4b5563) !important; min-width: 4px !important; }
#dash .bar b { text-align: right !important; }

#dash .card {
  background: #fff !important; border: 1px solid var(--line) !important; border-radius: 24px !important; padding: 24px !important;
  box-shadow: 0 1px 2px rgba(16,24,40,.04) !important; margin-bottom: 16px !important;
}
#dash .card h3 { font-size: 1.15rem !important; font-weight: 800 !important; letter-spacing: -.02em !important; margin: 0 0 4px !important; color: var(--ink) !important; }
#dash .head { display: flex !important; justify-content: space-between !important; align-items: flex-start !important; gap: 12px !important; flex-wrap: wrap !important; margin-bottom: 16px !important; }
#dash .head .hr { display: flex !important; gap: 10px !important; align-items: center !important; flex-wrap: wrap !important; }
#dash .tbl { overflow-x: auto !important; border: 1px solid var(--line) !important; border-radius: 14px !important; }
#dash .tbl table { width: 100% !important; border-collapse: collapse !important; font-size: .92rem !important; }
#dash .tbl th {
  text-align: left !important; padding: 12px 14px !important; background: var(--soft) !important; color: var(--muted) !important;
  font-size: .8rem !important; font-weight: 600 !important; text-transform: none !important; letter-spacing: 0 !important; white-space: nowrap !important;
}
#dash .tbl td { padding: 12px 14px !important; border-top: 1px solid var(--line) !important; text-align: left !important; }
#dash .tbl td.cat { background: var(--soft) !important; font-weight: 700 !important; font-size: .82rem !important; color: var(--muted) !important; }
#dash .tbl tfoot td { background: var(--soft) !important; font-weight: 700 !important; }

@media (max-width: 900px) {
  #dash .ov-grid { grid-template-columns: 1fr !important; }
  #dash .group, #dash .card { padding: 18px !important; }
  #dash .bar { grid-template-columns: 110px 1fr 48px !important; }
}
`;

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

  const to = period === 'all' ? 11 : +period;
  const all = period === 'all';

  const units = rows.reduce((a, r) => a + r.q, 0);
  const value = rows.reduce((a, r) => a + r.v, 0);
  const low = rows.filter((r) => r.q <= r.it.min).length;
  const hasPrice = items.some((it) => it.price > 0);
  const bx = rows.reduce((a, r) => a + r.q / (r.it.ppb || 1), 0);

  const tin = MONTHS.map((_, m) => rows.reduce((a, r) => a + r.yd.inn[m], 0));
  const tout = MONTHS.map((_, m) => rows.reduce((a, r) => a + r.yd.out[m], 0));
  const mx = Math.max(...tin, ...tout, 1);
  const noMovement = tin.every((v) => !v) && tout.every((v) => !v);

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

  return (
    <section className="view" id="dash">
      <style>{DASH_CSS}</style>
      <div className="group">
        <div className="group-head">
          <h3>Overview</h3>
          <span>{storeLabel} · {all ? `Full year ${year}` : `${MONTHS[to]} ${year}`}</span>
        </div>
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
        <div className="ov-grid">
          <div className="ov-left">
            <div className="panel"><h4>Stock in vs stock out by month</h4>
              <div id="chart">
                {noMovement ? (
                  <div className="empty-note">No stock in or out recorded for {year} yet. Record movements in Stocks to see the monthly trend.</div>
                ) : (
                  <>
                    <div className="legend">
                      <span><b className="bi"></b>Stock in</span>
                      <span><b className="bo"></b>Stock out</span>
                    </div>
                    <div className="chart">
                      {MONTHS.map((m, i) => (
                        <div className={'mc' + (!all && i === to ? ' sel' : '')} key={m}
                          title={`${m}: ${num(tin[i])} in, ${num(tout[i])} out`}>
                          <div className="pair">
                            <i className="bi" style={{ height: (tin[i] / mx * 100) + 'px' }}></i>
                            <i className="bo" style={{ height: (tout[i] / mx * 100) + 'px' }}></i>
                          </div>
                          {m}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="panel"><h4>Stock by category</h4>
              <div id="cats">
                {Object.keys(cats).length ? Object.keys(cats).map((k) => (
                  <div className="bar" key={k}>
                    <span title={k}>{k}</span>
                    <i style={{ width: (cats[k] / cm * 100) + '%' }}></i>
                    <b>{num(cats[k])}</b>
                  </div>
                )) : <p className="muted">No items yet.</p>}
              </div>
            </div>
          </div>
          <div className="panel"><h4>Needs restocking</h4>
            <ul className="list" id="lowl">
              {lowList.map((r) => {
                const s = statusOf(r.it, r.q);
                return <li key={r.it.id}><span>{r.it.name}</span>
                  <span className={'tag ' + s[0]}>{r.q <= 0 ? 'Out of stock' : r.q + ' left'}</span></li>;
              })}
              {!lowList.length && <li className="muted">All stock levels are healthy.</li>}
            </ul>
            <button className="btn" onClick={onGoStocks} style={{ marginTop: 14 }}>View in Stocks</button>
          </div>
        </div>
      </div>
      <div className="card" id="remainingCard">
        <div className="head">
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
                    let lc = null;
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
    </section>
  );
}