const crypto = require('node:crypto');
const mysql = require('mysql2/promise');

const SESSION_COOKIE = 'lkg_inventory_session';
const SESSION_SECONDS = 12 * 60 * 60;
const ACTIVITY_ACTIONS = new Set([
  'stock_entry_updated',
  'delivery_added',
  'delivery_edited',
  'delivery_deleted',
  'item_added',
  'item_removed',
]);

let pool;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
  return true;
}

function base64Url(value) {
  return Buffer.from(value).toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function readBase64Url(value) {
  return Buffer.from(value.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function getPool() {
  if (pool) return pool;
  const connectionString = process.env.MYSQL_URL;
  if (!connectionString) throw httpError(503, 'MySQL is not configured for this deployment.');

  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw httpError(503, 'MYSQL_URL is invalid.');
  }
  if (url.protocol !== 'mysql:' || !url.hostname || !url.pathname.slice(1)) {
    throw httpError(503, 'MYSQL_URL must be a complete mysql:// connection URL.');
  }

  pool = mysql.createPool({
    host: url.hostname,
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    waitForConnections: true,
    connectionLimit: 4,
    queueLimit: 0,
    timezone: 'Z',
    ssl: process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  return pool;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try {
    return JSON.parse(req.body);
  } catch {
    throw httpError(400, 'Request body must be valid JSON.');
  }
}

function sameSecret(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function normalizeUsername(value) {
  const username = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!/^[a-z0-9._-]{3,64}$/.test(username)) {
    throw httpError(400, 'Username must be at least 3 characters and use letters, numbers, dot, dash, or underscore.');
  }
  return username;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length < 8 || value.length > 200) {
    throw httpError(400, 'Password must be between 8 and 200 characters.');
  }
  return value;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) return reject(error);
      resolve(`scrypt$${salt.toString('hex')}$${key.toString('hex')}`);
    });
  });
}

function verifyPassword(password, storedHash) {
  const [algorithm, saltHex, hashHex] = String(storedHash || '').split('$');
  if (algorithm !== 'scrypt' || !/^[a-f0-9]{32}$/.test(saltHex || '') || !/^[a-f0-9]{128}$/.test(hashHex || '')) {
    return Promise.resolve(false);
  }
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, Buffer.from(saltHex, 'hex'), 64, { maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) return reject(error);
      resolve(crypto.timingSafeEqual(key, Buffer.from(hashHex, 'hex')));
    });
  });
}

function getAuthSecret() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw httpError(503, 'AUTH_SECRET must be set to a random value of at least 32 characters.');
  return secret;
}

function createSession(userId) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(JSON.stringify({
    sub: userId,
    exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS,
  }));
  const unsigned = `${header}.${payload}`;
  const signature = crypto.createHmac('sha256', getAuthSecret()).update(unsigned).digest();
  return `${unsigned}.${base64Url(signature)}`;
}

function verifySession(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw httpError(401, 'Please log in again.');
  const unsigned = `${parts[0]}.${parts[1]}`;
  const signature = crypto.createHmac('sha256', getAuthSecret()).update(unsigned).digest();
  const supplied = readBase64Url(parts[2]);
  if (signature.length !== supplied.length || !crypto.timingSafeEqual(signature, supplied)) {
    throw httpError(401, 'Please log in again.');
  }
  let payload;
  try {
    payload = JSON.parse(readBase64Url(parts[1]).toString('utf8'));
  } catch {
    throw httpError(401, 'Please log in again.');
  }
  if (!payload.sub || !Number.isInteger(payload.exp) || payload.exp <= Date.now() / 1000) {
    throw httpError(401, 'Please log in again.');
  }
  return payload;
}

function cookieValue(req, name) {
  const cookies = String(req.headers.cookie || '').split(';');
  for (const cookie of cookies) {
    const index = cookie.indexOf('=');
    if (index < 0 || cookie.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(cookie.slice(index + 1).trim());
    } catch {
      throw httpError(401, 'Please log in again.');
    }
  }
  return '';
}

function setSessionCookie(res, userId) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(createSession(userId))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure}`);
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}

function validateSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw httpError(403, 'Request origin is not allowed.');
  }
  const requestHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (parsed.host !== requestHost) throw httpError(403, 'Request origin is not allowed.');
}

async function getUserFromRequest(req) {
  const token = cookieValue(req, SESSION_COOKIE);
  if (!token) throw httpError(401, 'Please log in again.');
  const payload = verifySession(token);
  const [rows] = await getPool().execute(
    'SELECT id, username, full_name, role, created_by_name, created_at FROM users WHERE id = ? LIMIT 1',
    [payload.sub],
  );
  if (!rows.length) throw httpError(401, 'Please log in again.');
  return rows[0];
}

async function requireAdmin(req) {
  const user = await getUserFromRequest(req);
  if (user.role !== 'admin') throw httpError(403, 'Only an Admin can do that.');
  return user;
}

function publicUser(user) {
  return {
    id: user.id,
    user: user.username,
    name: user.full_name,
    role: user.role,
    createdByName: user.created_by_name,
    createdAt: user.created_at,
  };
}

function jsonValue(value) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      throw httpError(500, 'The saved inventory data is invalid.');
    }
  }
  return value;
}

function validStateKey(key) {
  return typeof key === 'string'
    && /^inv_[a-zA-Z0-9._-]{1,180}$/.test(key)
    && key !== 'inv_users'
    && key !== 'inv_session';
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw httpError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

async function createUser(db, fields) {
  const username = normalizeUsername(fields.username);
  const fullName = requiredText(fields.fullName, 'Full name', 120);
  const password = validatePassword(fields.password);
  if (!['admin', 'cashier'].includes(fields.role)) throw httpError(400, 'Choose Admin or Cashier.');
  const passwordHash = await hashPassword(password);
  const id = crypto.randomUUID();
  await db.execute(
    'INSERT INTO users (id, username, full_name, password_hash, role, created_by, created_by_name) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, username, fullName, passwordHash, fields.role, fields.createdBy || null, String(fields.createdByName || '').slice(0, 160)],
  );
  return { id, username, full_name: fullName, role: fields.role, created_by_name: fields.createdByName, created_at: new Date() };
}

function isDuplicateEntry(error) {
  return error && error.code === 'ER_DUP_ENTRY';
}

async function handleAuth(req, res, path, body, db) {
  if (path === 'auth/status' && req.method === 'GET') {
    const [[result]] = await db.query('SELECT COUNT(*) AS user_count FROM users');
    return send(res, 200, { needsInitialSetup: Number(result.user_count) === 0 });
  }

  if (path === 'auth/login' && req.method === 'POST') {
    const username = normalizeUsername(body.username);
    const password = typeof body.password === 'string' ? body.password : '';
    const requestedRole = body.role;
    const [rows] = await db.execute(
      'SELECT id, username, full_name, password_hash, role, created_by_name, created_at FROM users WHERE username = ? LIMIT 1',
      [username],
    );
    if (!rows.length || !(await verifyPassword(password, rows[0].password_hash))) {
      throw httpError(401, 'Wrong username or password. Please try again.');
    }
    if (requestedRole && rows[0].role !== requestedRole) {
      throw httpError(403, `That is a ${rows[0].role} account. Choose ${rows[0].role === 'admin' ? 'Admin' : 'Cashier'} above.`);
    }
    setSessionCookie(res, rows[0].id);
    return send(res, 200, { user: publicUser(rows[0]) });
  }

  if (path === 'auth/me' && req.method === 'GET') {
    const user = await getUserFromRequest(req);
    return send(res, 200, { user: publicUser(user) });
  }

  if (path === 'auth/logout' && req.method === 'POST') {
    clearSessionCookie(res);
    return send(res, 200, { success: true });
  }

  if (path === 'auth/bootstrap' && req.method === 'POST') {
    const expectedToken = process.env.BOOTSTRAP_TOKEN;
    if (!expectedToken) throw httpError(503, 'Initial Admin setup is not configured.');
    if (!sameSecret(body.setupToken, expectedToken)) throw httpError(403, 'The initial setup code is incorrect.');

    const connection = await db.getConnection();
    let lockHeld = false;
    try {
      const [[lock]] = await connection.query('SELECT GET_LOCK(?, 10) AS acquired', ['lkg_inventory_bootstrap']);
      if (Number(lock.acquired) !== 1) throw httpError(503, 'Could not reserve initial setup. Try again.');
      lockHeld = true;
      const [[count]] = await connection.query('SELECT COUNT(*) AS user_count FROM users');
      if (Number(count.user_count) !== 0) throw httpError(409, 'An account already exists. Ask the Admin to add your account.');
      const user = await createUser(db, {
        fullName: body.fullName,
        username: body.username,
        password: body.password,
        role: 'admin',
        createdBy: null,
        createdByName: 'Initial setup',
      });
      setSessionCookie(res, user.id);
      return send(res, 201, { user: publicUser(user) });
    } finally {
      if (lockHeld) await connection.query('SELECT RELEASE_LOCK(?)', ['lkg_inventory_bootstrap']);
      connection.release();
    }
  }

  if (path === 'auth/recover-admin' && req.method === 'POST') {
    const expectedToken = process.env.ADMIN_RECOVERY_TOKEN;
    if (!expectedToken) throw httpError(503, 'Admin recovery is not configured.');
    if (!sameSecret(body.recoveryToken, expectedToken)) throw httpError(403, 'The recovery code is incorrect.');
    const username = normalizeUsername(body.username);
    const passwordHash = await hashPassword(validatePassword(body.password));
    const [[count]] = await db.query("SELECT COUNT(*) AS admin_count FROM users WHERE role = 'admin'");
    if (Number(count.admin_count) !== 1) {
      throw httpError(409, 'Recovery is only available when exactly one Admin account exists.');
    }
    const [result] = await db.execute(
      "UPDATE users SET password_hash = ? WHERE username = ? AND role = 'admin'",
      [passwordHash, username],
    );
    if (result.affectedRows !== 1) throw httpError(404, 'Admin account not found. Check the username.');
    return send(res, 200, { success: true });
  }

  return false;
}

async function handleUsers(req, res, path, body, db) {
  if (path !== 'users' && !path.startsWith('users/')) return false;
  const user = await requireAdmin(req);
  if (path === 'users' && req.method === 'GET') {
    const [rows] = await db.query(
      'SELECT id, username, full_name, role, created_by_name, created_at FROM users ORDER BY created_at ASC',
    );
    return send(res, 200, { users: rows.map(publicUser) });
  }
  if (path === 'users' && req.method === 'POST') {
    try {
      const created = await createUser(db, {
        fullName: body.fullName,
        username: body.username,
        password: body.password,
        role: body.role,
        createdBy: user.id,
        createdByName: `${user.full_name} (${user.username})`,
      });
      return send(res, 201, { user: publicUser(created) });
    } catch (error) {
      if (isDuplicateEntry(error)) throw httpError(409, 'That username is already taken.');
      throw error;
    }
  }

  const resetMatch = path.match(/^users\/([^/]+)\/reset-password$/);
  if (resetMatch && req.method === 'POST') {
    const targetId = decodeURIComponent(resetMatch[1]);
    const passwordHash = await hashPassword(validatePassword(body.password));
    const [result] = await db.execute('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, targetId]);
    if (result.affectedRows !== 1) throw httpError(404, 'Account not found.');
    return send(res, 200, { success: true });
  }

  const deleteMatch = path.match(/^users\/([^/]+)$/);
  if (deleteMatch && req.method === 'DELETE') {
    const targetId = decodeURIComponent(deleteMatch[1]);
    if (targetId === user.id) throw httpError(409, 'You cannot remove your own account while signed in.');
    const [targets] = await db.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [targetId]);
    if (!targets.length) throw httpError(404, 'Account not found.');
    if (targets[0].role === 'admin') {
      const [[count]] = await db.query("SELECT COUNT(*) AS admin_count FROM users WHERE role = 'admin'");
      if (Number(count.admin_count) <= 1) throw httpError(409, 'The last Admin account cannot be removed.');
    }
    await db.execute('DELETE FROM users WHERE id = ?', [targetId]);
    return send(res, 200, { success: true });
  }
  return false;
}

async function handleState(req, res, path, body, requestUrl, db) {
  if (path !== 'state') return false;
  const user = await getUserFromRequest(req);
  if (path === 'state' && req.method === 'GET') {
    const [rows] = await db.query('SELECT state_key, state_value FROM app_state ORDER BY state_key');
    return send(res, 200, {
      state: rows.map((row) => ({ key: row.state_key, value: jsonValue(row.state_value) })),
    });
  }
  if (path === 'state' && req.method === 'PUT') {
    if (!validStateKey(body.key) || !Object.prototype.hasOwnProperty.call(body, 'value')) {
      throw httpError(400, 'A valid inventory key and value are required.');
    }
    const serialized = JSON.stringify(body.value);
    if (serialized === undefined) throw httpError(400, 'Inventory value must be JSON serializable.');
    await db.execute(
      `INSERT INTO app_state (state_key, state_value, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE state_value = VALUES(state_value), updated_by = VALUES(updated_by), updated_at = CURRENT_TIMESTAMP(3)`,
      [body.key, serialized, user.id],
    );
    return send(res, 200, { success: true });
  }
  if (path === 'state' && req.method === 'DELETE') {
    const key = requestUrl.searchParams.get('key');
    if (!validStateKey(key)) throw httpError(400, 'A valid inventory key is required.');
    await db.execute('DELETE FROM app_state WHERE state_key = ?', [key]);
    return send(res, 200, { success: true });
  }
  return false;
}

async function handleActivity(req, res, path, body, db) {
  if (path !== 'activity') return false;
  const user = await getUserFromRequest(req);
  if (path === 'activity' && req.method === 'GET') {
    if (user.role !== 'admin') throw httpError(403, 'Only an Admin can view the activity log.');
    const [rows] = await db.query(
      `SELECT actor_username, actor_name, actor_role, action, store_key, item_name, item_unit,
              entry_type, quantity_before, quantity_after, activity_date, details, created_at
       FROM activity_logs ORDER BY created_at DESC LIMIT 200`,
    );
    return send(res, 200, { records: rows });
  }
  if (path === 'activity' && req.method === 'POST') {
    if (!ACTIVITY_ACTIONS.has(body.action)) throw httpError(400, 'Activity type is invalid.');
    const storeKey = requiredText(body.store_key, 'Store', 40);
    const itemName = requiredText(body.item_name, 'Item name', 160);
    const itemUnit = typeof body.item_unit === 'string' && body.item_unit.trim()
      ? body.item_unit.trim().slice(0, 40)
      : 'pc';
    const activityDate = typeof body.activity_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.activity_date)
      ? body.activity_date
      : null;
    if (!activityDate) throw httpError(400, 'Activity date must use YYYY-MM-DD format.');
    const entryType = body.entry_type === 'in' || body.entry_type === 'out' ? body.entry_type : null;
    const quantity = (value) => value === null || value === undefined
      ? null
      : Number.isInteger(value) && value >= 0
        ? value
        : (() => { throw httpError(400, 'Activity quantities must be non-negative integers.'); })();
    await db.execute(
      `INSERT INTO activity_logs
       (actor_id, actor_username, actor_name, actor_role, action, store_key, item_id, item_name,
        item_unit, entry_type, quantity_before, quantity_after, activity_date, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id,
        user.username,
        user.full_name,
        user.role,
        body.action,
        storeKey,
        body.item_id === null || body.item_id === undefined ? null : String(body.item_id).slice(0, 80),
        itemName,
        itemUnit,
        entryType,
        quantity(body.quantity_before),
        quantity(body.quantity_after),
        activityDate,
        typeof body.details === 'string' ? body.details.slice(0, 1000) : null,
      ],
    );
    return send(res, 201, { success: true });
  }
  return false;
}

module.exports = async function handler(req, res) {
  try {
    const requestUrl = new URL(req.url, `https://${req.headers.host || 'localhost'}`);
    const path = requestUrl.pathname.replace(/^\/api\/?/, '');
    const body = parseBody(req);
    if (req.method !== 'GET' && req.method !== 'HEAD') validateSameOrigin(req);
    if (req.method === 'OPTIONS') {
      res.setHeader('Allow', 'GET, HEAD, POST, PUT, DELETE, OPTIONS');
      return send(res, 204, {});
    }

    const db = getPool();
    const authResult = await handleAuth(req, res, path, body, db);
    if (authResult !== false) return authResult;
    const usersResult = await handleUsers(req, res, path, body, db);
    if (usersResult !== false) return usersResult;
    const stateResult = await handleState(req, res, path, body, requestUrl, db);
    if (stateResult !== false) return stateResult;
    const activityResult = await handleActivity(req, res, path, body, db);
    if (activityResult !== false) return activityResult;
    return send(res, 404, { error: 'API route not found.' });
  } catch (error) {
    if (!error.status || error.status >= 500) console.error('Inventory API error:', error);
    return send(res, error.status || 500, {
      error: error.status ? error.message : 'The server could not complete the request.',
    });
  }
};
