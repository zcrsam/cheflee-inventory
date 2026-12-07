// Port of backend/app/Services/StockMath.php — daily stock math shared with the API.
export const BASE_YEAR = 2026;
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const sum = (a, f, t) => { let s = 0; for (let i = f; i <= t; i++) s += a[i] || 0; return s; };

export const dim = (y, m) => new Date(y, m + 1, 0).getDate();

// how many days of month m in year y may hold seeded figures
export function lim(y, m, now = new Date()) {
  const ty = now.getFullYear(), cm = now.getMonth(), td = now.getDate();
  if (y < ty) return dim(y, m);
  if (y > ty) return 0;
  if (m < cm) return dim(y, m);
  if (m === cm) return td;
  return 0;
}

// seed daily array for an item/month with no override
export function seed(it, type, y, m, now = new Date()) {
  const a = Array(31).fill(0);
  if (y !== BASE_YEAR) return a;
  const src = type === 'in' ? it.binn : it.bout;
  const tot = (src && src[m]) || 0;
  const l = lim(y, m, now);
  if (!tot || !l) return a;
  if (type === 'in') { a[0] = tot; return a; }
  for (let k = 0; k < tot; k++) a[(k * 7 + it.id * 3 + m * 5) % l]++;
  return a;
}

export const cellKey = (id, type, y, m) => `${id}|${type}|${y}|${m}`;

export function grid(it, type, y, m, cells, now) {
  const k = cellKey(it.id, type, y, m);
  const v = cells[k];
  return v ? v.slice() : seed(it, type, y, m, now);
}

// Opening stock of a year = first opening stock + everything received minus sold in prior years.
export function openYear(it, y, cells, now) {
  if (y <= it.oy) return 0;
  let b = it.open || 0;
  for (let yy = it.oy; yy < y; yy++) {
    for (let m = 0; m < 12; m++) {
      b += sum(grid(it, 'in', yy, m, cells, now), 0, 30) - sum(grid(it, 'out', yy, m, cells, now), 0, 30);
    }
  }
  return b;
}

// Per-item figures for one year: opening at year start + 12 monthly in/out totals.
export function yearTotals(it, cells, y, now) {
  const yopen = openYear(it, y, cells, now);
  const inn = [], out = [];
  for (let m = 0; m < 12; m++) {
    inn[m] = sum(grid(it, 'in', y, m, cells, now), 0, 30);
    out[m] = sum(grid(it, 'out', y, m, cells, now), 0, 30);
  }
  return { yopen, inn, out };
}

// Opening stock at the start of month m in year y.
export function openingQty(it, yd, y, m) {
  let b = yd.yopen;
  if (y === it.oy && m >= it.om) b += it.open || 0;
  for (let k = 0; k < m; k++) b += yd.inn[k] - yd.out[k];
  return b;
}

// End-of-month quantity (stock left at the end of month m).
export function endQty(it, yd, y, m) {
  let b = openingQty(it, yd, y, m);
  b += yd.inn[m] - yd.out[m];
  return b;
}
