'use strict';
// Inti aplikasi: helper, API, tema, router, modal, toast.
const SC = { meta: null, me: null, routes: {}, actions: {}, onChange: {}, onInput: {}, loc: null };
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- format ----------
const dateFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const dateLong = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtDate = (d) => dateFmt.format(new Date(d + 'T00:00:00Z'));
const fmtDateLong = (d) => dateLong.format(new Date(d + 'T00:00:00Z'));
const hh = (h) => String(h).padStart(2, '0') + ':00';
const rp = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const initials = (n) => String(n).split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const sportOf = (key) => SC.meta.sports.find((s) => s.key === key);
Object.assign(SC, { esc, $, $$, fmtDate, fmtDateLong, hh, rp, addDays, sportOf });

// ---------- ikon (SVG garis, satu bobot; menggantikan emoji) ----------
const ICONS = {
  badminton: '<circle cx="12" cy="18" r="3"/><path d="M10.2 15.6L6 4M13.8 15.6L18 4M12 15V3.5M6 4c4 1.4 8 1.4 12 0"/>',
  futsal: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6l4 2.9-1.5 4.7h-5L8 10.5zM12 3v4.6M16 10.5l4.4-1.4M14.5 15.2l2.7 3.7M9.5 15.2l-2.7 3.7M8 10.5L3.6 9.1"/>',
  padel: '<ellipse cx="10" cy="9" rx="6" ry="6.5"/><path d="M14.2 13.8l5.8 5.8"/><path d="M8 7h.01M12 7h.01M10 10h.01M8 12.5h.01M12 12.5h.01" stroke-width="2.4"/>',
  tenis: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6c3.4 3.4 3.4 9.4 0 12.8M18.4 5.6c-3.4 3.4-3.4 9.4 0 12.8"/>',
  basket: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c2.6 2.6 2.6 10.2 0 12.8M18.4 5.6c-2.6 2.6-2.6 10.2 0 12.8"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  gps: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.4l6-.8z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 01-8 0zM8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/>',
};
SC.ico = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

// ---------- komponen kecil ----------
SC.avatar = (u, cls = '') => `<span class="av ${cls}" style="background:hsl(${(u.id * 47) % 360} 52% 29%)" aria-hidden="true">${esc(initials(u.name))}</span>`;
SC.tier = (t) => `<span class="tier t-${esc(t)}">${esc(t)}</span>`;
SC.fairClass = (s) => (s >= 78 ? 'fp-good' : s >= 62 ? 'fp-ok' : 'fp-bad');
SC.fairBadge = (f) => `<span class="fp-score ${SC.fairClass(f.score)}" title="Skor fair play dari ${f.n} penilaian"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/>${f.score >= 62 ? '<path d="M9 12l2 2 4-4"/>' : '<path d="M12 8v5M12 16.5v.01"/>'}</svg><span class="num">${f.score}</span> <span style="font-weight:650">${esc(f.label)}</span></span>`;
SC.tagPills = (tags) => tags.map((t) => `<span class="pill ${t.neg ? 'bad' : 'good'}">${esc(t.label)} · ${t.n}</span>`).join('');
SC.sportChips = (sel, act, only) => `<div class="chips" role="group" aria-label="Pilih olahraga">${SC.meta.sports.filter((s) => !only || only.includes(s.key))
  .map((s) => `<button type="button" class="chip" data-act="${act}" data-sport="${s.key}" aria-pressed="${s.key === sel}">${SC.ico(s.key)}${esc(s.name)}</button>`).join('')}</div>`;
// Ilustrasi atlet bergaya garis tangan multiwarna (asli, digenerate dari kerangka pose; jitter deterministik).
SC.athletes = () => {
  let seed = 7; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - .5);
  const poses = [ // tenis/badminton, sepak bola, basket; koordinat lokal 0–120 × 0–190
    { dx: 14, dy: 26, parts: [[[50,34],[50,100]], [[50,42],[76,36],[94,18],[104,2]], [[50,44],[30,60],[22,80]], [[50,100],[34,130],[20,170]], [[50,100],[68,128],[88,162]]], head: [50,20], round: [[108,-6,12,7,-35]] },
    { dx: 214, dy: 30, parts: [[[55,34],[50,100]], [[55,44],[30,52],[10,40]], [[55,44],[80,56],[96,70]], [[50,100],[48,135],[46,176]], [[50,100],[80,114],[104,138]]], head: [55,21], round: [[118,150,9,9,0]] },
    { dx: 104, dy: 218, parts: [[[50,34],[52,98]], [[50,44],[74,64],[82,92]], [[50,44],[26,60],[14,46]], [[52,98],[30,128],[22,172]], [[52,98],[74,132],[82,174]]], head: [50,21], round: [[84,118,11,11,0]] },
  ];
  const ink = ['var(--ink1)', 'var(--ink2)', 'var(--ink3)', 'var(--ink4)'];
  const J = (pts, dx, dy, off) => pts.map(([x, y], i) => { const n = pts[Math.min(i + 1, pts.length - 1)], pr = pts[Math.max(i - 1, 0)]; const vx = n[0] - pr[0], vy = n[1] - pr[1], l = Math.hypot(vx, vy) || 1; return [x + dx - vy / l * off + rnd() * 3.6, y + dy + vx / l * off + rnd() * 3.6]; });
  const path = (q) => { let d = `M${q[0][0].toFixed(1)} ${q[0][1].toFixed(1)}`; for (let i = 1; i < q.length - 1; i++) d += `Q${q[i][0].toFixed(1)} ${q[i][1].toFixed(1)} ${((q[i][0] + q[i + 1][0]) / 2).toFixed(1)} ${((q[i][1] + q[i + 1][1]) / 2).toFixed(1)}`; const e = q[q.length - 1]; return d + `L${e[0].toFixed(1)} ${e[1].toFixed(1)}`; };
  let out = '';
  poses.forEach((P, pi) => {
    P.parts.forEach((seg, si) => { [-3.5, 0, 3.5].forEach((off, k) => { out += `<path d="${path(J(seg, P.dx, P.dy, off * (si === 0 ? 1.7 : 1)))}" stroke="${ink[(k + si + pi) % 4]}"/>`; }); });
    for (let k = 0; k < 3; k++) out += `<ellipse cx="${P.dx + P.head[0] + rnd() * 2}" cy="${P.dy + P.head[1] + rnd() * 2}" rx="${10 + k}" ry="${11 + k}" stroke="${ink[(k + pi) % 4]}"/>`;
    P.round.forEach(([x, y, rx, ry, rot]) => { for (let k = 0; k < 2; k++) out += `<ellipse cx="${P.dx + x + rnd() * 2}" cy="${P.dy + y + rnd() * 2}" rx="${rx + k}" ry="${ry + k}" transform="rotate(${rot} ${P.dx + x} ${P.dy + y})" stroke="${ink[(k + 2 + pi) % 4]}"/>`; });
    out += `<path d="M${P.dx - 6} ${P.dy + 178} q${60 + pi * 4} ${6} ${112} ${rnd() * 4}" stroke="${ink[pi % 4]}" opacity=".5"/>`;
  });
  return `<svg class="athletes" viewBox="0 0 400 410" preserveAspectRatio="xMidYMid meet" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${out}</svg>`;
};
SC.courtLines = () => '<svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#fff" stroke-width="1.4"><rect x="10" y="8" width="180" height="84" rx="3"/><path d="M100 8v84M10 30h180M10 70h180M55 30v40M145 30v40"/><circle cx="100" cy="50" r="9"/></svg>';
SC.empty = (title, text, cta = '') => `<div class="empty"><b>${esc(title)}</b><p>${text}</p>${cta ? `<div style="margin-top:16px">${cta}</div>` : ''}</div>`;
SC.defaultDate = () => (SC.meta.hour >= 21 ? addDays(SC.meta.today, 1) : SC.meta.today);

// ---------- API ----------
SC.api = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin' });
  let data = null; try { data = await r.json(); } catch { /* kosong */ }
  if (!r.ok) { const e = new Error((data && data.error) || 'Terjadi kesalahan jaringan'); e.status = r.status; e.code = data && data.code; throw e; }
  return data;
};
SC.refreshMe = async () => {
  const d = await SC.api('GET', '/api/me');
  SC.me = d.guest ? null : d;
  if (SC.me && SC.me.lat != null && (!SC.loc || SC.loc.src !== 'gps')) SC.loc = { lat: SC.me.lat, lng: SC.me.lng, label: SC.me.area, src: 'profile' };
  if (!SC.me && SC.loc && SC.loc.src === 'profile') SC.loc = null;
  SC.renderChrome();
};
SC.requireLogin = () => {
  if (SC.me) return true;
  location.hash = '#/login?next=' + encodeURIComponent(location.hash.slice(1) || '/');
  return false;
};

// ---------- tema ----------
const ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>';
SC.setTheme = (t) => {
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('sc-theme', t); } catch { /* abaikan */ }
  const b = $('#theme-btn');
  b.innerHTML = t === 'dark' ? ICON_SUN : ICON_MOON;
  b.setAttribute('aria-label', t === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap');
  b.title = b.getAttribute('aria-label');
};

// ---------- chrome (nav, user) ----------
const I = {
  courts: '<path d="M3 7h18v10H3zM12 7v10M3 12h18"/>',
  spar: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.7 6 5.5"/>',
  matches: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.1 1.1 6L12 16.6 6.7 19.5l1.1-6L3.4 9.4l6-.8z"/>',
  bookings: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  board: '<path d="M7 20V10M12 20V4M17 20v-7"/>',
};
const NAV = [['/courts', 'Lapangan', 'courts'], ['/sparring', 'Sparring', 'spar'], ['/matches', 'Pertandingan', 'matches'], ['/bookings', 'Booking', 'bookings'], ['/leaderboard', 'Peringkat', 'board']];
SC.renderChrome = () => {
  const cur = SC.path || '/';
  const active = (p) => (cur === p || cur.startsWith(p + '/') ? ' aria-current="page"' : '');
  $('#nav').innerHTML = NAV.map(([p, l]) => `<a href="#${p}"${active(p)}>${l}</a>`).join('');
  $('#tabbar').innerHTML = NAV.map(([p, l, ic]) => `<a href="#${p}"${active(p)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[ic]}</svg>${l === 'Pertandingan' ? 'Laga' : l}</a>`).join('');
  $('#user-slot').innerHTML = SC.me
    ? `<a class="user-chip" href="#/profile" aria-label="Profil ${esc(SC.me.name)}">${SC.avatar(SC.me, 'sm')}<span class="nm">${esc(SC.me.name.split(' ')[0])}</span></a>`
    : '<a class="btn primary sm" href="#/login">Masuk</a>';
};

// ---------- toast & modal ----------
SC.toast = (msg, bad = false) => {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : ''); t.textContent = msg;
  const box = $('#toasts');
  while (box.children.length >= 2) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(() => t.remove(), 3500);
};
SC.modal = ({ title, body, actions = [], onOpen }) => {
  const prev = document.activeElement;
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-title"><header><h2 id="m-title" style="font-size:1.3rem">${esc(title)}</h2><button class="x" type="button" aria-label="Tutup" data-close>&times;</button></header><div class="m-body">${body}</div><div class="err" id="m-err" role="alert"></div><footer></footer></div>`;
  const box = $('.modal', ov), foot = $('footer', ov);
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); };
  const setErr = (m) => { $('#m-err', ov).textContent = m || ''; };
  const ctx = { close, box, setErr };
  for (const a of actions) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn ' + (a.cls || ''); b.textContent = a.label;
    b.addEventListener('click', async () => {
      if (!a.onClick) return close();
      b.disabled = true; setErr('');
      try { await a.onClick(ctx); } catch (e) { setErr(e.message); }
      b.disabled = false;
    });
    foot.appendChild(b);
  }
  if (!actions.length) foot.remove();
  function onKey(e) {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    const f = $$('button:not([disabled]), input, select, textarea, a[href]', box).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', onKey);
  ov.addEventListener('mousedown', (e) => { if (e.target === ov || e.target.closest('[data-close]')) close(); });
  $('#modal-root').appendChild(ov);
  if (onOpen) onOpen(ctx);
  (box.querySelector('input,select,.opt input') || foot?.querySelector('button.primary') || box.querySelector('button')).focus();
  return ctx;
};

// ---------- lokasi ----------
SC.areaOptions = (sel) => SC.meta.areas.map((a) => `<option value="${esc(a.name)}"${a.name === sel ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
SC.useGps = () => new Promise((resolve, reject) => {
  if (!navigator.geolocation) return reject(new Error('Browser tidak mendukung geolokasi'));
  navigator.geolocation.getCurrentPosition(
    (p) => { SC.loc = { lat: p.coords.latitude, lng: p.coords.longitude, label: 'Lokasi GPS', src: 'gps' }; resolve(SC.loc); },
    () => reject(new Error('Izin lokasi ditolak. Pilih area secara manual.')), { timeout: 8000 });
});
SC.setAreaLoc = (name) => {
  const a = SC.meta.areas.find((x) => x.name === name);
  if (a) SC.loc = { lat: a.lat, lng: a.lng, label: a.name, src: 'area' };
};

// ---------- router ----------
SC.view = (html) => { $('#main').innerHTML = html; };
SC.route = async () => {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  SC.path = path; SC.query = Object.fromEntries(new URLSearchParams(qs || ''));
  SC.renderChrome();
  const key = Object.keys(SC.routes).find((k) => k === path || (k.endsWith('/*') && path.startsWith(k.slice(0, -1))));
  const token = (SC.routeToken = (SC.routeToken || 0) + 1);
  SC.view('<div class="empty">Memuat…</div>');
  window.scrollTo(0, 0);
  try {
    if (!key) { SC.view(SC.empty('Halaman tidak ditemukan', 'Alamat yang kamu buka tidak ada.', '<a class="btn primary" href="#/">Ke beranda</a>')); return; }
    await SC.routes[key](path);
    if (token !== SC.routeToken) return;
  } catch (e) {
    if (token !== SC.routeToken) return;
    if (e.status === 401) { SC.me = null; SC.renderChrome(); SC.requireLogin(); return; }
    SC.view(SC.empty('Terjadi kesalahan', esc(e.message), '<button class="btn" data-act="reload">Coba lagi</button>'));
  }
  $('#main').focus({ preventScroll: true });
};
SC.actions.reload = () => SC.route();

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = SC.actions[el.dataset.act];
  if (!fn) return;
  const r = fn(el, e);
  if (r && r.catch) r.catch((err) => SC.toast(err.message, true));
});
// Elemen non-tombol berperan tombol (mis. titik radar) juga bisa dipicu Enter/Spasi.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('[role="button"][data-act]');
  if (!el || el.tagName === 'BUTTON') return;
  e.preventDefault(); el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
document.addEventListener('change', (e) => { const el = e.target.closest('[data-chg]'); if (el && SC.onChange[el.dataset.chg]) SC.onChange[el.dataset.chg](el, e); });
document.addEventListener('input', (e) => { const el = e.target.closest('[data-inp]'); if (el && SC.onInput[el.dataset.inp]) SC.onInput[el.dataset.inp](el, e); });
