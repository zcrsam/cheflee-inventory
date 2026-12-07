// API client for the Laravel backend (Sanctum bearer token).
let token = localStorage.getItem('inv_token') || '';
let onUnauthorized = () => {};

export function setToken(t) {
  token = t || '';
  if (token) localStorage.setItem('inv_token', token);
  else localStorage.removeItem('inv_token');
}
export const getToken = () => token;
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

async function req(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch('/api' + path, {
    method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON */ }
  if (res.status === 401 && token) { onUnauthorized(); }
  if (!res.ok) {
    const msg = (data && (data.error || data.message)) || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  status: () => req('/auth/status'),
  setup: (b) => req('/auth/setup', { method: 'POST', body: b }),
  login: (b) => req('/auth/login', { method: 'POST', body: b }),
  me: () => req('/me'),
  logout: () => req('/auth/logout', { method: 'POST' }),
  config: () => req('/config'),
  store: (key) => req(`/stores/${key}`),
  putCell: (key, b) => req(`/stores/${key}/cells`, { method: 'PUT', body: b }),
  createItem: (b) => req('/items', { method: 'POST', body: b }),
  deleteItem: (id) => req(`/items/${id}`, { method: 'DELETE' }),
  createDelivery: (b) => req('/deliveries', { method: 'POST', body: b }),
  updateDelivery: (id, b) => req(`/deliveries/${id}`, { method: 'PUT', body: b }),
  deleteDelivery: (id) => req(`/deliveries/${id}`, { method: 'DELETE' }),
  activity: () => req('/activity'),
  users: () => req('/users'),
  createUser: (b) => req('/users', { method: 'POST', body: b }),
  resetPassword: (id, password) => req(`/users/${id}/password`, { method: 'PUT', body: { password } }),
  deleteUser: (id) => req(`/users/${id}`, { method: 'DELETE' }),
  backup: () => req('/backup'),
  restore: (backup) => req('/backup/restore', { method: 'POST', body: backup }),
};
