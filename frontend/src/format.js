import { MONTHS } from './stockMath.js';

export const num = (n) => Number(n || 0).toLocaleString('en-PH');
export const peso = (n) => '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const signed = (n) => (n > 0 ? '+' : '') + num(n);

export function boxes(q, p, u, hasBox) {
  u = u || 'pcs';
  if (hasBox === false) return num(q) + ' ' + u;
  p = p || 1;
  const b = Math.floor(q / p), r = q % p;
  return b && r ? b + ' box + ' + r + ' ' + u : b ? b + ' box' : r ? r + ' ' + u : '0';
}

export function statusOf(it, q) {
  return q <= 0 ? ['out', 'Out of stock'] : q <= it.min ? ['low', 'Low stock'] : ['ok', 'In stock'];
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const fmtDateTime = (iso) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString();
};

export { MONTHS };
