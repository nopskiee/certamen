'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const D = require('./lib/domain');
const { seedStatic, refreshDynamic } = require('./lib/seed');
const { HttpError, nowWIB, int } = require('./lib/util');

seedStatic();
const tick = () => { refreshDynamic(); require('./lib/domain').expireStaleChallenges(); };
tick();
setInterval(tick, 60 * 60 * 1000).unref();

const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };
const COOKIE = 'sc_session';

// ---------- router ----------
const routes = [];
const route = (method, pattern, handler, opts = {}) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), handler, ...opts });
const A = { auth: true };

route('GET', '/api/meta', () => D.meta());
route('POST', '/api/auth/register', ({ body, res }) => {
  const u = D.register(body);
  setSession(res, D.createSession(u.id));
  return D.meView(u);
});
route('POST', '/api/auth/login', ({ body, res, ip }) => {
  throttle(ip);
  const u = D.login(body.email, body.password);
  setSession(res, D.createSession(u.id));
  return D.meView(u);
});
route('POST', '/api/auth/logout', ({ token, res }) => { D.destroySession(token); res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`); return { ok: true }; });
route('GET', '/api/me', ({ user }) => (user ? D.meView(user) : { guest: true }));
route('PUT', '/api/me', ({ user, body }) => D.meView(D.updateProfile(user, body)), A);
route('POST', '/api/me/sports', ({ user, body }) => { D.setLevel(user.id, body.sport, body.level); return D.meView(user); }, A);

route('GET', '/api/courts/search', ({ query, user }) => {
  const lat = query.lat != null ? Number(query.lat) : user?.lat ?? null;
  const lng = query.lng != null ? Number(query.lng) : user?.lng ?? null;
  return D.searchCourts({ sport: query.sport, date: query.date, lat: Number.isFinite(lat) ? lat : null, lng: Number.isFinite(lng) ? lng : null });
});
route('POST', '/api/bookings', ({ user, body }) => {
  const id = D.bookCourt(user.id, int(body.court_id, 1, 1e9, 'Lapangan'), body.date, int(body.start_hour, 0, 24, 'Jam'), int(body.hours ?? 1, 1, 3, 'Durasi'));
  return { id };
}, A);
route('GET', '/api/bookings', ({ user }) => D.myBookings(user.id), A);
route('POST', '/api/bookings/:id/cancel', ({ user, params }) => D.cancelBooking(user.id, int(params.id, 1, 1e9, 'id')) && { ok: true }, A);

route('POST', '/api/requests', ({ user, body }) => ({ id: D.createRequest(user, body) }), A);
route('GET', '/api/requests', ({ user }) => D.myRequests(user.id), A);
route('DELETE', '/api/requests/:id', ({ user, params }) => { D.cancelRequest(user.id, int(params.id, 1, 1e9, 'id')); return { ok: true }; }, A);
route('POST', '/api/matchmaking/search', ({ user, body }) => D.searchOpponents(user, body), A);
route('POST', '/api/matchmaking/suggest', ({ user, body }) => D.suggestCourts(user, body), A);

route('POST', '/api/matches', ({ user, body }) => ({ id: D.createChallenge(user, body) }), A);
route('GET', '/api/matches', ({ user }) => D.matchesOf(user.id), A);
route('POST', '/api/matches/:id/respond', ({ user, params, body }) => {
  const id = int(params.id, 1, 1e9, 'id');
  if (body.accept) D.acceptMatch(id, user.id); else D.declineMatch(id, user.id);
  return { ok: true };
}, A);
route('POST', '/api/matches/:id/cancel', ({ user, params }) => D.cancelMatch(int(params.id, 1, 1e9, 'id'), user.id), A);
route('POST', '/api/matches/:id/result', ({ user, params, body }) => { D.reportResult(int(params.id, 1, 1e9, 'id'), user.id, body.winner_id, body.score); return { ok: true }; }, A);
route('POST', '/api/matches/:id/confirm', ({ user, params, body }) => D.confirmResult(int(params.id, 1, 1e9, 'id'), user.id, !!body.agree), A);
route('POST', '/api/matches/:id/fairplay', ({ user, params, body }) => { D.rateFairplay(int(params.id, 1, 1e9, 'id'), user.id, body.stars, body.tags); return { ok: true }; }, A);

route('GET', '/api/leaderboard', ({ query, user }) => D.leaderboard(query.sport, user?.id));
route('GET', '/api/users/:id', ({ params }) => D.profile(int(params.id, 1, 1e9, 'id')));

// ---------- util HTTP ----------
const attempts = new Map();
function throttle(ip) { // maks 10 percobaan login / 5 menit / IP
  const now = Date.now();
  const arr = (attempts.get(ip) || []).filter((t) => now - t < 300000);
  if (arr.length >= 10) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 'throttled');
  arr.push(now); attempts.set(ip, arr);
}
function setSession(res, token) {
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}`);
}
function cookies(req) {
  const o = {};
  for (const p of (req.headers.cookie || '').split(';')) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  return o;
}
function send(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > 100_000) { reject(new HttpError(413, 'Permintaan terlalu besar')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(v && typeof v === 'object' ? v : {}); }
      catch { reject(new HttpError(400, 'JSON tidak valid')); }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const method = req.method;
  let matched = null, params = {};
  for (const r of routes) {
    if (r.method !== method) continue;
    const m = r.re.exec(url.pathname);
    if (m) { matched = r; params = m.groups || {}; break; }
  }
  if (!matched) {
    if (routes.some((r) => r.re.test(url.pathname))) throw new HttpError(405, 'Metode tidak diizinkan');
    throw new HttpError(404, 'Endpoint tidak ditemukan');
  }
  // Perlindungan CSRF: permintaan yang mengubah data wajib JSON (tidak bisa dikirim form lintas-situs) + cek Origin.
  if (method !== 'GET') {
    const origin = req.headers.origin;
    if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Origin tidak diizinkan');
    if (!String(req.headers['content-type'] || '').startsWith('application/json') && method !== 'DELETE') throw new HttpError(415, 'Content-Type harus application/json');
  }
  const token = cookies(req)[COOKIE];
  const user = D.userFromToken(token);
  if (matched.auth && !user) throw new HttpError(401, 'Silakan masuk terlebih dahulu', 'auth');
  const body = method === 'GET' || method === 'DELETE' ? {} : await readBody(req);
  const query = Object.fromEntries(url.searchParams);
  const ip = req.socket.remoteAddress || 'x';
  const out = await matched.handler({ req, res, user, token, params, query, body, ip });
  send(res, 200, out ?? { ok: true });
}

function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  if (rel === '/' || !path.extname(rel)) rel = '/index.html'; // SPA
  const file = path.resolve(PUBLIC, '.' + rel);
  if (file !== PUBLIC && !file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end('Forbidden'); } // cegah path traversal
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Tidak ditemukan'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; frame-ancestors 'none'");
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    if (e instanceof HttpError) return send(res, e.status, { error: e.message, code: e.code });
    console.error(e);
    send(res, 500, { error: 'Terjadi kesalahan di server' });
  }
});

const PORT = Number(process.env.PORT) || 3000;
if (require.main === module) {
  server.listen(PORT, () => {
    const n = nowWIB();
    console.log(`Certamen berjalan di http://localhost:${PORT}  (WIB ${n.date} ${String(n.hour).padStart(2, '0')}:00)`);
    console.log('Akun demo: demo@smartcourt.id / demo1234');
  });
}
module.exports = server;
