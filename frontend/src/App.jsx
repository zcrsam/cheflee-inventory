import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { cellKey, BASE_YEAR } from './stockMath.js';
import { Landing, Login, Setup, LandingStyles } from './components/AuthScreens.jsx';
import Dashboard from './components/Dashboard.jsx';
import StorePicker from './components/StorePicker.jsx';
import Stocks from './components/Stocks.jsx';
import Deliveries from './components/Deliveries.jsx';
import Activity from './components/Activity.jsx';
import Settings from './components/Settings.jsx';
import { MONTHS } from './stockMath.js';
import { persistBackup, readAutoBackup } from './autoBackup.js';
import landingPhoto from './landingpage-photo.png';

const APP_CSS = `
body:has(#app) { background: #eceef2 !important; color-scheme: light !important; }
#app {
  --ink: #111827 !important; --muted: #6b7280 !important; --line: #e8eaee !important; --soft: #f6f7f9 !important; --accent: #e03a2f !important;
  min-height: 100vh !important; background: #eceef2 !important; color: var(--ink) !important; color-scheme: light !important;
}
#app header.top {
  position: sticky !important; top: 0 !important; z-index: 20 !important; background: #ffffff !important;
  -webkit-backdrop-filter: saturate(180%) blur(14px) !important; backdrop-filter: saturate(180%) blur(14px) !important;
  border-bottom: 1px solid #dfe2e8 !important; box-shadow: 0 10px 28px -14px rgba(16,24,40,.28) !important; color: var(--ink) !important;
}
#app .topin { max-width: 1200px !important; margin: 0 auto !important; padding: 12px 24px !important; display: flex !important; align-items: center !important; flex-wrap: wrap !important; gap: 10px 20px !important; }
#app .header-logo { font-size: 1rem !important; font-weight: 800 !important; letter-spacing: -.01em !important; white-space: nowrap !important; color: var(--ink) !important; }
#app #tabs { display: flex !important; gap: 4px !important; flex-wrap: wrap !important; }
#app .tab {
  padding: 8px 14px !important; border: 0 !important; border-radius: 999px !important; background: transparent !important; color: var(--muted) !important;
  font-weight: 600 !important; font-size: .92rem !important; cursor: pointer !important; transition: background .15s, color .15s !important;
}
#app .tab:hover { background: var(--soft) !important; color: var(--ink) !important; }
#app .tab[aria-current="true"] { background: var(--ink) !important; color: #fff !important; }
#app #storeseg {
  order: 5 !important; flex-basis: 100% !important; display: flex !important; gap: 4px !important; padding: 4px !important; width: max-content !important; max-width: 100% !important;
  overflow-x: auto !important; background: var(--soft) !important; border: 1px solid var(--line) !important; border-radius: 999px !important;
}
#app #storeseg[hidden] { display: none !important; }
#app #storeseg .tab[aria-current="true"] { background: #fff !important; color: var(--ink) !important; box-shadow: 0 1px 3px rgba(16,24,40,.14) !important; }
#app .sp { flex: 1 !important; }
#app #who { font-size: .88rem !important; color: var(--muted) !important; }
#app .btn {
  padding: 9px 18px !important; border-radius: 999px !important; border: 1px solid var(--line) !important; background: #fff !important; color: var(--ink) !important;
  font-weight: 600 !important; cursor: pointer !important; transition: transform .15s, background .15s !important;
}
#app .btn:hover { background: var(--soft) !important; }
#app .btn.pri { background: var(--ink) !important; color: #fff !important; border-color: var(--ink) !important; }
#app .btn.pri:hover { background: #1f2937 !important; }
#app .btn.sm { padding: 6px 14px !important; font-size: .85rem !important; }
#app #logout { color: var(--accent) !important; border-color: #f3c9c6 !important; background: #fff !important; }
#app .btn:disabled { opacity: .5 !important; cursor: not-allowed !important; }
#app select {
  padding: 9px 12px !important; border-radius: 12px !important; border: 1px solid var(--line) !important; background-color: #fff !important;
  color: var(--ink) !important; font-weight: 600 !important; font-size: .9rem !important;
}
#app .wrap { max-width: 1200px !important; margin: 0 auto !important; padding: 28px 24px 64px !important; }
#app #head {
  display: flex !important; justify-content: space-between !important; align-items: flex-end !important; flex-wrap: wrap !important; gap: 16px !important;
  margin: 0 0 24px !important; padding: 0 !important; background: transparent !important; color: var(--ink) !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
}
#app #head h2 { margin: 0 0 4px !important; font-size: 1.8rem !important; font-weight: 800 !important; letter-spacing: -.02em !important; color: var(--ink) !important; }
#app #head .muted { color: var(--muted) !important; }
#app #head .hr { display: flex !important; align-items: center !important; flex-wrap: wrap !important; gap: 10px !important; }
#app #head label { display: inline-flex !important; align-items: center !important; gap: 8px !important; font-size: .85rem !important; color: var(--muted) !important; }
#app .print-dialog {
  position: fixed !important; inset: 0 !important; margin: auto !important; height: fit-content !important; z-index: 50 !important; border: 1px solid var(--line) !important;
  border-radius: 20px !important; padding: 24px !important; background: #fff !important; color: var(--ink) !important; box-shadow: 0 24px 60px -16px rgba(16,24,40,.35) !important;
}
#app .print-dialog .hr { display: flex !important; flex-wrap: wrap !important; gap: 8px !important; margin-top: 14px !important; }

#app .logo, #app .header-logo { flex: 0 0 auto !important; width: auto !important; max-width: none !important; overflow: visible !important; position: static !important; margin: 0 !important; text-overflow: clip !important; }
#app .nav-logo { height: 42px !important; width: auto !important; display: block !important; flex: 0 0 auto !important; border-radius: 8px !important; }
#app #tabs { position: static !important; margin: 0 !important; }
#app select {
  -webkit-appearance: none !important; appearance: none !important; padding-right: 34px !important; color-scheme: light !important;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%236b7280' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") !important;
  background-repeat: no-repeat !important; background-position: right 12px center !important;
}
#app input, #app textarea { background: #fff !important; color: var(--ink) !important; border-color: var(--line) !important; color-scheme: light !important; }
@media (max-width: 720px) {
  #app .topin { padding: 10px 16px !important; }
  #app .wrap { padding: 20px 16px 48px !important; }
  #app #head h2 { font-size: 1.5rem !important; }
}
`;

const BRAND = 'LKG MART — Legazpi Korean Grocery';
const PERM = { admin: ['dash', 'stocks', 'deliveries', 'activity', 'settings', 'pick'], cashier: ['stocks', 'deliveries', 'settings', 'pick'] };
const VIEWS = { dash: 'Dashboard', stocks: 'Stocks', deliveries: 'Deliveries', activity: 'Activity log', settings: 'Settings', pick: 'Stores' };
const FALLBACK_STORES = { w1: 'Walk in 1', w2: 'Walk in 2', alcohol: 'ALCOHOL AND DRINKS', foods: 'Foods', nonfood: 'NON FOOD', noodles: 'NOODLES' };

const sessionKey = 'inv_session';
const readSession = () => { try { return JSON.parse(localStorage.getItem(sessionKey) || 'null'); } catch { return null; } };

export default function App() {
  const [stage, setStage] = useState('boot'); // boot | front | login | setup | app | error
  const [bootError, setBootError] = useState('');
  const [me, setMe] = useState(null);
  const [stores, setStores] = useState(FALLBACK_STORES);
  const [view, setView] = useState('dash');
  const [store, setStore] = useState('w1');
  const [data, setData] = useState({});
  const dataRef = useRef({});
  const chains = useRef({});

  const [year, setYear] = useState(Math.max(BASE_YEAR, new Date().getFullYear()));
  const [period, setPeriod] = useState('all');
  const [month, setMonth] = useState(new Date().getMonth());
  const [mode, setMode] = useState('out');
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [printStore, setPrintStore] = useState(null);
  const [printOpen, setPrintOpen] = useState(false);

  const setPack = useCallback((key, pack) => {
    dataRef.current = { ...dataRef.current, [key]: pack };
    setData(dataRef.current);
  }, []);

  const backupTimer = useRef(null);
  const queueBackup = useCallback(() => {
    clearTimeout(backupTimer.current);
    backupTimer.current = setTimeout(() => persistBackup(dataRef.current), 800);
  }, []);

  const loadStore = useCallback(async (key) => {
    const prev = dataRef.current[key] || {};
    setPack(key, { ...prev, loading: true });
    try {
      const res = await api.store(key);
      setPack(key, { loading: false, loaded: true, offline: false, error: null, items: res.items || [], cells: res.cells || {}, deliveries: res.deliveries || [] });
      queueBackup();
    } catch (e) {
      // Fall back to the on-device auto-backup so the app still works offline.
      const cached = readAutoBackup()?.stores?.[key];
      if (cached) {
        setPack(key, { loading: false, loaded: false, offline: true, error: null, ...cached });
      } else {
        setPack(key, { ...prev, loading: false, loaded: false, error: e.message });
        throw e;
      }
    }
  }, [setPack, queueBackup]);

  const ensureStore = useCallback((key) => {
    const p = dataRef.current[key];
    if (!p || (!p.loading && !p.loaded)) loadStore(key).catch(() => {});
  }, [loadStore]);

  const saveSession = (u, st) => {
    localStorage.setItem(sessionKey, JSON.stringify({ user: u.user, store: st }));
  };

  const enter = useCallback((user, cfg) => {
    if (cfg && cfg.stores) setStores(cfg.stores);
    const sess = readSession();
    const st = sess && sess.store && (cfg?.stores ? cfg.stores[sess.store] : FALLBACK_STORES[sess.store]) ? sess.store : 'w1';
    const u = { id: user.id, user: user.user, name: user.name, role: user.role };
    setMe(u);
    setStore(st);
    setView(PERM[u.role][0]);
    setStage('app');
    saveSession(u, st);
    ensureStore(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureStore]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* token may already be invalid */ }
    setToken(null);
    setMe(null);
    dataRef.current = {};
    setData({});
    setStage('front');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const boot = useCallback(async () => {
    setStage('boot');
    setBootError('');
    if (!getToken()) { setStage('front'); return; }
    try {
      const meRes = await api.me();
      let cfg = null;
      try { cfg = await api.config(); } catch { /* fallback store labels */ }
      enter(meRes.user, cfg);
    } catch (e) {
      if (e.status === 401) { setToken(null); setStage('front'); }
      else { setBootError(e.message || 'Could not reach the server.'); setStage('error'); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { setToken(null); setMe(null); setStage('front'); });
    boot();
  }, [boot]);

  const go = (v) => {
    if (!me) return;
    const allowed = PERM[me.role] || [];
    if (!allowed.includes(v)) v = allowed[0];
    setView(v);
  };

  const changeStore = (st) => {
    setStore(st);
    if (me) saveSession(me, st);
    ensureStore(st);
  };

  // Serialized cell writes per store; optimistic local update, refetch on failure.
  const commitCell = useCallback((storeKey, payload) => {
    const { item_id, direction, year: y, month: m, days } = payload;
    const key = cellKey(item_id, direction, y, m);
    setPack(storeKey, (() => {
      const p = dataRef.current[storeKey];
      if (!p || !p.cells) return p;
      return { ...p, cells: { ...p.cells, [key]: days } };
    })());
    queueBackup();
    const run = (chains.current[storeKey] || Promise.resolve())
      .then(() => api.putCell(storeKey, payload));
    chains.current[storeKey] = run.catch(() => {});
    return run.catch(async (e) => {
      await loadStore(storeKey).catch(() => {});
      throw e;
    });
  }, [setPack, loadStore, queueBackup]);

  const addItem = useCallback(async (fields) => {
    await api.createItem(fields);
    await loadStore(fields.store);
  }, [loadStore]);

  const removeItem = useCallback(async (storeKey, id) => {
    await api.deleteItem(id);
    await loadStore(storeKey);
  }, [loadStore]);

  const createDelivery = useCallback(async (b) => {
    await api.createDelivery(b);
    await loadStore(b.store);
  }, [loadStore]);

  const updateDelivery = useCallback(async (id, b, storeKey) => {
    await api.updateDelivery(id, b);
    await loadStore(storeKey);
  }, [loadStore]);

  const deleteDelivery = useCallback(async (id, storeKey) => {
    await api.deleteDelivery(id);
    await loadStore(storeKey);
  }, [loadStore]);

  const reloadAll = useCallback(() => {
    Object.keys(dataRef.current).forEach((k) => loadStore(k).catch(() => {}));
    ensureStore(store);
  }, [loadStore, ensureStore, store]);

  // Print flow: load the chosen store's data, print the remaining-stocks card, then restore.
  useEffect(() => {
    if (!printStore) return;
    const done = () => setPrintStore(null);
    window.addEventListener('afterprint', done);
    const t = setTimeout(done, 15000);
    const p = setTimeout(() => window.print(), 80);
    return () => { window.removeEventListener('afterprint', done); clearTimeout(t); clearTimeout(p); };
  }, [printStore]);

  const choosePrintStore = (k) => {
    setPrintOpen(false);
    ensureStore(k);
    setPrintStore(k);
  };

  const isAdmin = me?.role === 'admin';
  const pack = data[printStore || store] || {};
  const packLoading = pack.loading;

  const handleLogin = async (res) => {
    setToken(res.token);
    let cfg = null;
    try { cfg = await api.config(); } catch { /* fallback store labels */ }
    enter(res.user, cfg);
  };

  const handleSetup = async (res) => {
    setToken(res.token);
    let cfg = null;
    try { cfg = await api.config(); } catch { /* fallback store labels */ }
    enter(res.user, cfg);
  };

  const asof = (() => {
    const to = period === 'all' ? 11 : +period;
    const all = period === 'all';
    return (all ? `Full year. Stock levels are as of end of December ${year}.` : `${MONTHS[to]} ${year}. Stock levels are as of end of ${MONTHS[to]}.`)
      + (year > BASE_YEAR ? ` Opening stock is carried over from December ${year - 1}.` : '');
  })();

  const tabs = me ? PERM[me.role].filter((v) => v !== 'pick') : [];

  return (
    <>
      <LandingStyles />
      <style>{APP_CSS}</style>
      {stage === 'boot' && <div className="pw landing" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><p className="muted">Loading…</p></div>}
      {stage === 'error' && (
        <section id="front"><div className="pw landing">
          <div className="hero">
            <span className="eyebrow">LKG MART INVENTORY SYSTEM</span>
            <h1 className="brand-text hero-logo">{BRAND}</h1>
            <p>Could not connect to the server. {bootError}</p>
            <div className="hr">
              <button className="btn pri" onClick={boot}>Try again</button>
              <button className="btn" onClick={() => { setToken(null); setStage('front'); }}>Log in instead</button>
            </div>
          </div>
        </div></section>
      )}
      {stage === 'front' && <Landing onLogin={() => setStage('login')} />}
      {stage === 'login' && <Login onLogin={handleLogin} onSetup={() => setStage('setup')} onBack={() => setStage('front')} />}
      {stage === 'setup' && <Setup onDone={handleSetup} onBack={() => setStage('login')} />}
      {stage === 'app' && me && (
        <div id="app">
          <header className="top">
            <div className="topin">
              <img className="nav-logo" src={landingPhoto} alt={BRAND} />
              <nav id="tabs">
                {tabs.map((v) => (
                  <button key={v} className="tab" aria-current={view === v} onClick={() => go(v)}>{VIEWS[v]}</button>
                ))}
              </nav>
              <div className="seg" hidden={!(isAdmin && view !== 'settings' && view !== 'deliveries')} id="storeseg">
                {Object.entries(stores).map(([k, label]) => (
                  <button key={k} className="tab" aria-current={store === k} onClick={() => changeStore(k)}>{label}</button>
                ))}
              </div>
              <span className="sp"></span>
              <span className="muted" id="who">{me.name} · {me.role}</span>
              <button className="btn sm" id="logout" onClick={logout}>Log out</button>
            </div>
          </header>
          {printOpen && (
            <dialog className="print-dialog" open>
              <h3>Choose a store to print</h3>
              <p className="muted">Select which store's remaining stocks to print.</p>
              <div className="hr">
                {Object.entries(stores).map(([k, label]) => (
                  <button key={k} className="btn" onClick={() => choosePrintStore(k)}>{label}</button>
                ))}
                <button className="btn" onClick={() => setPrintOpen(false)}>Cancel</button>
              </div>
            </dialog>
          )}
          <main className="wrap">
            {view === 'dash' && (
              <div className="head" id="head">
                <div><h2 id="vt">Dashboard · {stores[store] || store}</h2><span className="muted" id="asof">{asof}</span></div>
                <div className="hr">
                  <label className="muted">Year
                    <select id="dyear" value={year} onChange={(e) => setYear(+e.target.value)}>
                      {(() => { const ys = []; for (let y = BASE_YEAR; y <= Math.max(BASE_YEAR, new Date().getFullYear()) + 1; y++) ys.push(y); return ys.map((y) => <option key={y} value={y}>{y}</option>); })()}
                    </select>
                  </label>
                  <label className="muted">Period
                    <select id="period" value={period} onChange={(e) => setPeriod(e.target.value)}>
                      <option value="all">All year {year}</option>
                      {MONTHS.map((m, i) => <option key={m} value={i}>{m} {year}</option>)}
                    </select>
                  </label>
                  <button className="btn" type="button" id="printStocks" onClick={() => setPrintOpen(true)}>Print</button>
                  <button className="btn pri" onClick={() => go('stocks')}>Go to Stocks</button>
                </div>
              </div>
            )}
            {packLoading && <p className="muted">Loading inventory…</p>}
            {pack.offline && (
              <p className="warn" role="alert">
                Offline — showing your last saved copy. <button className="btn sm" onClick={() => loadStore(store)}>Retry connection</button>
              </p>
            )}
            {pack.error && <p className="err" role="alert">Could not load this store: {pack.error}</p>}
            {!packLoading && !pack.error && view === 'dash' && (
              <Dashboard pack={pack} storeLabel={stores[store] || store} year={year} setYear={setYear}
                period={period} setPeriod={setPeriod} onGoStocks={() => go('stocks')} />
            )}
            {view === 'pick' && <StorePicker stores={stores} onPick={(k) => { changeStore(k); setView('stocks'); }} />}
            {view === 'stocks' && (
              <Stocks pack={pack} store={store} storeLabel={stores[store] || store} isAdmin={isAdmin}
                year={year} setYear={setYear} month={month} setMonth={setMonth} mode={mode} setMode={setMode}
                search={search} setSearch={setSearch} cat={cat} setCat={setCat}
                page={page} setPage={setPage} pageSize={pageSize} setPageSize={setPageSize}
                onCellCommit={(item_id, direction, y, m, days) => commitCell(store, { item_id, direction, year: y, month: m, days })}
                onAddItem={(f) => addItem({ ...f, store })}
                onRemoveItem={(id) => removeItem(store, id)}
                onSwitchStore={() => go('pick')}
                onBackToDash={isAdmin ? () => go('dash') : null} />
            )}
            {view === 'deliveries' && (
              <Deliveries stores={stores} me={me} getPack={(k) => data[k] || {}}
                ensureStore={ensureStore}
                onCreate={createDelivery}
                onUpdate={(id, b, st) => updateDelivery(id, b, st)}
                onDelete={(id, st) => deleteDelivery(id, st)} />
            )}
            {view === 'activity' && isAdmin && <Activity stores={stores} />}
            {view === 'settings' && (
              <Settings me={me} onLogout={logout} onDataChanged={reloadAll} />
            )}
          </main>
        </div>
      )}
    </>
  );
}