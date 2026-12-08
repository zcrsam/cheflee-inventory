import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import { cellKey, BASE_YEAR } from './stockMath.js';
import { Landing, Login, Setup } from './components/AuthScreens.jsx';
import Dashboard from './components/Dashboard.jsx';
import StorePicker from './components/StorePicker.jsx';
import Stocks from './components/Stocks.jsx';
import Deliveries from './components/Deliveries.jsx';
import Activity from './components/Activity.jsx';
import Settings from './components/Settings.jsx';
import { MONTHS } from './stockMath.js';
import { persistBackup, readAutoBackup } from './autoBackup.js';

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
      {stage === 'boot' && <div className="pw landing" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><p className="muted">Loading…</p></div>}
      {stage === 'error' && (
        <section id="front"><div className="pw landing">
          <div className="hero">
            <span className="eyebrow">LKG MART INVENTORY SYSTEM</span>
            <h1 className="brand-text hero-logo">LKG MART — Chef Lee Korean Grocery</h1>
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
              <b className="logo brand-text header-logo">LKG MART — Chef Lee Korean Grocery</b>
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
