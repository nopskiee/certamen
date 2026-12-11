'use strict';
// Logika bisnis: rating, fair play, booking, matchmaking, dan alur pertandingan.

const crypto = require('node:crypto');
const { tx, q } = require('./db');
const elo = require('./elo');
const { HttpError, nowWIB, addDays, isDate, slotInPast, haversine, bearing, AREAS, int, num, str } = require('./util');

const OPEN_HOUR = 7, CLOSE_HOUR = 23; // lapangan buka 07:00 – 23:00
const TAGS_POS = ['sportif', 'tepat_waktu', 'komunikatif', 'jujur'];
const TAGS_NEG = ['telat', 'kasar', 'curang', 'tidak_hadir'];
const TAG_LABEL = {
  sportif: 'Sportif', tepat_waktu: 'Tepat waktu', komunikatif: 'Komunikatif', jujur: 'Jujur',
  telat: 'Datang telat', kasar: 'Kasar', curang: 'Curang', tidak_hadir: 'Tidak hadir',
};
// Bobot skor kecocokan lawan (total 100).
const W = { skill: 45, fair: 25, near: 30 };

// ---------- fair play ----------
// Skor 0–100 = rata-rata bintang (1–5) × 20, dengan prior Bayesian (4 penilaian semu bernilai 4,2)
// agar pemain baru tidak langsung 100 dan satu penilaian buruk tidak menghancurkan reputasi.
function fairScore(u) { return Math.round(((4.2 * 4 + u.fp_sum) / (4 + u.fp_n)) * 20); }
function fairLabel(s) {
  if (s >= 90) return 'Sangat sportif';
  if (s >= 78) return 'Sportif';
  if (s >= 62) return 'Cukup baik';
  return 'Perlu perhatian';
}
function topTags(userId, limit = 3) {
  const rows = q.all('SELECT tags FROM fairplay WHERE ratee_id=?', userId);
  const c = {};
  // tag_seed: riwayat penilaian awal pemain simulasi, format "tag:jumlah,tag:jumlah"
  const seed = q.get('SELECT tag_seed FROM users WHERE id=?', userId)?.tag_seed || '';
  for (const part of seed.split(',').filter(Boolean)) { const [t, n] = part.split(':'); c[t] = (c[t] || 0) + Number(n); }
  for (const r of rows) for (const t of r.tags.split(',').filter(Boolean)) c[t] = (c[t] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([t, n]) => ({ tag: t, label: TAG_LABEL[t] || t, n, neg: TAGS_NEG.includes(t) }));
}

// ---------- pengguna ----------
function hashPassword(pw, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  return { salt, hash: crypto.scryptSync(pw, salt, 64).toString('hex') };
}
function verifyPassword(pw, user) {
  if (!user.pass_hash) return false;
  const a = Buffer.from(crypto.scryptSync(pw, user.salt, 64).toString('hex'));
  const b = Buffer.from(user.pass_hash);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  q.run('INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)', sha(token), userId, Date.now() + 30 * 864e5);
  return token;
}
function userFromToken(token) {
  if (!token) return null;
  const s = q.get('SELECT * FROM sessions WHERE token_hash=?', sha(token));
  if (!s) return null;
  if (s.expires < Date.now()) { q.run('DELETE FROM sessions WHERE token_hash=?', s.token_hash); return null; }
  return q.get('SELECT * FROM users WHERE id=?', s.user_id) || null;
}
function destroySession(token) { if (token) q.run('DELETE FROM sessions WHERE token_hash=?', sha(token)); }

function sportByKey(key) {
  const s = q.get('SELECT * FROM sports WHERE key=?', String(key || ''));
  if (!s) throw new HttpError(400, 'Olahraga tidak dikenal', 'bad_input');
  return s;
}
function ratingsOf(userId) {
  return q.all(`SELECT s.key sport, s.name sport_name, s.icon, r.elo, r.games, r.wins, r.losses
    FROM ratings r JOIN sports s ON s.id=r.sport_id WHERE r.user_id=? ORDER BY s.id`, userId)
    .map((r) => ({ ...r, tier: elo.tier(r.elo) }));
}
function publicUser(u) {
  const score = fairScore(u);
  return { id: u.id, name: u.name, area: u.area, is_bot: !!u.is_bot, fair: { score, label: fairLabel(score), n: u.fp_n } };
}
function meView(u) {
  return { ...publicUser(u), email: u.email, lat: u.lat, lng: u.lng, ratings: ratingsOf(u.id) };
}
function setLevel(userId, sportKey, level) {
  const sport = sportByKey(sportKey);
  if (!(level in elo.START)) throw new HttpError(400, 'Level tidak valid', 'bad_input');
  q.run('INSERT OR IGNORE INTO ratings(user_id,sport_id,elo) VALUES(?,?,?)', userId, sport.id, elo.START[level]);
}

function register({ name, email, password, area, levels }) {
  name = str(name, 2, 40, 'Nama');
  email = str(email, 5, 80, 'Email').toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, 'Format email tidak valid', 'bad_input');
  password = str(password, 8, 100, 'Kata sandi');
  if (!AREAS[area]) throw new HttpError(400, 'Pilih area tempat tinggalmu', 'bad_input');
  if (q.get('SELECT 1 x FROM users WHERE email=?', email)) throw new HttpError(409, 'Email sudah terdaftar', 'email_taken');
  const { salt, hash } = hashPassword(password);
  return tx(() => {
    const [lat, lng] = AREAS[area];
    const r = q.run('INSERT INTO users(name,email,pass_hash,salt,area,lat,lng) VALUES(?,?,?,?,?,?,?)', name, email, hash, salt, area, lat, lng);
    const id = Number(r.lastInsertRowid);
    const entries = Object.entries(levels && typeof levels === 'object' ? levels : {});
    if (!entries.length) entries.push(['badminton', 'menengah']);
    for (const [sp, lv] of entries) setLevel(id, sp, lv);
    return q.get('SELECT * FROM users WHERE id=?', id);
  });
}
function login(email, password) {
  const u = q.get('SELECT * FROM users WHERE email=? AND is_bot=0', String(email || '').toLowerCase().trim());
  if (!u || !verifyPassword(String(password || ''), u)) throw new HttpError(401, 'Email atau kata sandi salah', 'bad_login');
  return u;
}
function updateProfile(u, b) {
  let { name, area, lat, lng } = b;
  if (name !== undefined) name = str(name, 2, 40, 'Nama'); else name = u.name;
  if (lat !== undefined && lng !== undefined) {
    lat = num(lat, -11.5, 6.5, 'Lintang'); lng = num(lng, 94, 142, 'Bujur');
    area = 'Lokasi GPS';
  } else if (area !== undefined) {
    if (!AREAS[area]) throw new HttpError(400, 'Area tidak dikenal', 'bad_input');
    [lat, lng] = AREAS[area];
  } else { area = u.area; lat = u.lat; lng = u.lng; }
  q.run('UPDATE users SET name=?, area=?, lat=?, lng=? WHERE id=?', name, area, lat, lng, u.id);
  return q.get('SELECT * FROM users WHERE id=?', u.id);
}

// ---------- venue & ketersediaan ----------
function courtsView(venueId, sportId) {
  return q.all(`SELECT c.id, c.name, c.price, c.surface, s.key sport, s.name sport_name FROM courts c JOIN sports s ON s.id=c.sport_id
    WHERE c.venue_id=? ${sportId ? 'AND c.sport_id=?' : ''} ORDER BY c.id`, ...(sportId ? [venueId, sportId] : [venueId]));
}
/** Cari venue + lapangan kosong untuk satu olahraga & tanggal, urut jarak dari titik (lat,lng). */
function searchCourts({ sport, date, lat, lng }) {
  const sp = sportByKey(sport);
  if (!isDate(date)) throw new HttpError(400, 'Tanggal tidak valid', 'bad_input');
  const taken = {};
  for (const r of q.all('SELECT court_id,hour FROM slots WHERE date=?', date)) (taken[r.court_id] ||= new Set()).add(r.hour);
  const venues = q.all('SELECT * FROM venues');
  const out = [];
  for (const v of venues) {
    const courts = courtsView(v.id, sp.id);
    if (!courts.length) continue;
    const km = lat != null ? haversine(lat, lng, v.lat, v.lng) : null;
    out.push({
      id: v.id, name: v.name, area: v.area, address: v.address, hue: v.hue, amenities: v.amenities.split(','),
      km: km == null ? null : Math.round(km * 10) / 10,
      courts: courts.map((c) => {
        const set = taken[c.id] || new Set();
        const hours = [];
        for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) hours.push({ hour: h, free: !set.has(h) && !slotInPast(date, h) });
        return { ...c, hours };
      }),
    });
  }
  out.sort((a, b) => (a.km ?? 0) - (b.km ?? 0) || a.name.localeCompare(b.name));
  return out;
}

/** Buat booking. Aman dipanggil di dalam transaksi lain. Konflik → 409 (dijamin PRIMARY KEY slots). */
function bookCourt(userId, courtId, date, startHour, hours, matchId = null, seed = 0) {
  if (!isDate(date)) throw new HttpError(400, 'Tanggal tidak valid', 'bad_input');
  const today = nowWIB().date;
  if (date < today || date > addDays(today, 30)) throw new HttpError(400, 'Booking hanya bisa untuk 30 hari ke depan', 'bad_input');
  if (startHour < OPEN_HOUR || startHour + hours > CLOSE_HOUR) throw new HttpError(400, `Jam operasional ${OPEN_HOUR}:00–${CLOSE_HOUR}:00`, 'bad_input');
  if (!seed && slotInPast(date, startHour)) throw new HttpError(400, 'Jam tersebut sudah lewat', 'past');
  const court = q.get('SELECT * FROM courts WHERE id=?', courtId);
  if (!court) throw new HttpError(404, 'Lapangan tidak ditemukan', 'not_found');
  return tx(() => {
    const total = court.price * hours;
    const r = q.run('INSERT INTO bookings(court_id,user_id,date,start_hour,hours,total,match_id,seed) VALUES(?,?,?,?,?,?,?,?)',
      courtId, userId, date, startHour, hours, total, matchId, seed);
    const bid = Number(r.lastInsertRowid);
    try {
      for (let h = startHour; h < startHour + hours; h++) q.run('INSERT INTO slots(court_id,date,hour,booking_id) VALUES(?,?,?,?)', courtId, date, h, bid);
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e.message))) throw new HttpError(409, 'Slot sudah dipesan orang lain. Pilih jam lain.', 'slot_taken');
      throw e;
    }
    return bid;
  });
}
function releaseBooking(bookingId) {
  q.run("UPDATE bookings SET status='cancelled' WHERE id=?", bookingId);
  q.run('DELETE FROM slots WHERE booking_id=?', bookingId);
}
function bookingView(row) {
  return {
    id: row.id, date: row.date, start_hour: row.start_hour, hours: row.hours, total: row.total, status: row.status,
    match_id: row.match_id, court: row.cname, sport: row.skey, sport_name: row.sname, icon: row.icon,
    venue: row.vname, area: row.varea, hue: row.hue,
    past: slotInPast(row.date, row.start_hour + row.hours - 1),
  };
}
function myBookings(userId) {
  return q.all(`SELECT b.*, c.name cname, s.key skey, s.name sname, s.icon, v.name vname, v.area varea, v.hue
    FROM bookings b JOIN courts c ON c.id=b.court_id JOIN sports s ON s.id=c.sport_id JOIN venues v ON v.id=c.venue_id
    WHERE (b.user_id=? OR b.match_id IN (SELECT id FROM matches WHERE p2=? AND status IN ('scheduled','awaiting_confirm','completed','disputed')))
    AND b.seed=0 ORDER BY b.date DESC, b.start_hour DESC`, userId, userId).map(bookingView);
}
function cancelBooking(userId, id) {
  return tx(() => {
    const b = q.get('SELECT * FROM bookings WHERE id=?', id);
    if (!b || b.user_id !== userId) throw new HttpError(404, 'Booking tidak ditemukan', 'not_found');
    if (b.status !== 'confirmed') throw new HttpError(409, 'Booking sudah dibatalkan', 'bad_state');
    if (b.match_id) throw new HttpError(409, 'Booking ini terkait pertandingan. Batalkan lewat halaman Pertandingan.', 'bad_state');
    if (slotInPast(b.date, b.start_hour)) throw new HttpError(409, 'Booking yang sudah berjalan tidak bisa dibatalkan', 'bad_state');
    releaseBooking(id);
    return true;
  });
}

// ---------- permintaan sparring & matchmaking ----------
function parseWindow(b) {
  const date = b.date;
  if (!isDate(date)) throw new HttpError(400, 'Tanggal tidak valid', 'bad_input');
  const today = nowWIB().date;
  if (date < today || date > addDays(today, 14)) throw new HttpError(400, 'Tanggal sparring maksimal 14 hari ke depan', 'bad_input');
  const duration = int(b.duration ?? 1, 1, 3, 'Durasi');
  const from = int(b.from, OPEN_HOUR, CLOSE_HOUR - 1, 'Jam mulai');
  const to = int(b.to, OPEN_HOUR + 1, CLOSE_HOUR, 'Jam selesai');
  if (to - from < duration) throw new HttpError(400, 'Rentang waktu lebih pendek dari durasi main', 'bad_input');
  if (slotInPast(date, to - duration)) throw new HttpError(400, 'Rentang waktu sudah lewat', 'past');
  const maxKm = num(b.maxKm ?? 15, 1, 60, 'Jarak maksimum');
  return { date, duration, from, to, maxKm };
}
function myRating(userId, sportId) {
  const r = q.get('SELECT * FROM ratings WHERE user_id=? AND sport_id=?', userId, sportId);
  if (!r) throw new HttpError(409, 'Atur levelmu untuk olahraga ini dulu', 'need_level');
  return r;
}
function locOf(u, b) {
  if (b.lat != null && b.lng != null && b.lat !== '' && b.lng !== '') return { lat: num(b.lat, -11.5, 6.5, 'Lintang'), lng: num(b.lng, 94, 142, 'Bujur') };
  if (u.lat == null) throw new HttpError(400, 'Lokasi belum diatur', 'bad_input');
  return { lat: u.lat, lng: u.lng };
}

function createRequest(u, b) {
  const sport = sportByKey(b.sport);
  myRating(u.id, sport.id);
  const w = parseWindow(b);
  const loc = locOf(u, b);
  if (q.get("SELECT COUNT(*) n FROM requests WHERE user_id=? AND status='open'", u.id).n >= 5) throw new HttpError(409, 'Maksimal 5 permintaan sparring terbuka', 'limit');
  const r = q.run('INSERT INTO requests(user_id,sport_id,date,from_hour,to_hour,duration,max_km,lat,lng) VALUES(?,?,?,?,?,?,?,?,?)',
    u.id, sport.id, w.date, w.from, w.to, w.duration, w.maxKm, loc.lat, loc.lng);
  return Number(r.lastInsertRowid);
}
function myRequests(userId) {
  return q.all(`SELECT r.*, s.key sport, s.name sport_name, s.icon FROM requests r JOIN sports s ON s.id=r.sport_id
    WHERE r.user_id=? AND r.status IN ('open','held') ORDER BY r.date, r.from_hour`, userId)
    .filter((r) => !slotInPast(r.date, r.to_hour - r.duration));
}
function cancelRequest(userId, id) {
  const r = q.get('SELECT * FROM requests WHERE id=?', id);
  if (!r || r.user_id !== userId) throw new HttpError(404, 'Permintaan tidak ditemukan', 'not_found');
  if (r.status !== 'open') throw new HttpError(409, 'Permintaan tidak bisa dibatalkan', 'bad_state');
  q.run("UPDATE requests SET status='cancelled' WHERE id=?", id);
}

/**
 * Skor kecocokan lawan (0–100):
 *   skill  = 1 − |ΔElo| / 400                 (lawan seimbang → 1)
 *   fair   = skor fair play / 100
 *   near   = 1 − jarak / jarak_maks
 *   total  = 45·skill + 25·fair + 30·near
 */
function scoreCandidate(myElo, theirElo, fair, km, maxKm) {
  const skill = Math.max(0, 1 - Math.abs(myElo - theirElo) / 400);
  const f = Math.max(0, Math.min(1, fair / 100));
  const near = Math.max(0, 1 - km / maxKm);
  const total = W.skill * skill + W.fair * f + W.near * near;
  return { total: Math.round(total * 10) / 10, parts: { skill: Math.round(skill * 100), fair: Math.round(f * 100), near: Math.round(near * 100) } };
}

function searchOpponents(u, b) {
  const sport = sportByKey(b.sport);
  const me = myRating(u.id, sport.id);
  const w = parseWindow(b);
  const loc = locOf(u, b);
  const minFair = int(b.minFair ?? 0, 0, 100, 'Fair play minimum');
  const rows = q.all(`SELECT r.id rid, r.from_hour, r.to_hour, r.duration, r.lat rlat, r.lng rlng, r.max_km,
      u.id uid, u.name, u.area, u.is_bot, u.fp_sum, u.fp_n, k.elo, k.games, k.wins, k.losses
    FROM requests r JOIN users u ON u.id=r.user_id JOIN ratings k ON k.user_id=r.user_id AND k.sport_id=r.sport_id
    WHERE r.status='open' AND r.sport_id=? AND r.date=? AND r.user_id<>?`, sport.id, w.date, u.id);
  const out = [];
  for (const r of rows) {
    const s = Math.max(w.from, r.from_hour), e = Math.min(w.to, r.to_hour);
    if (e - s < Math.max(w.duration, 1)) continue;
    if (slotInPast(w.date, e - w.duration)) continue;
    const km = haversine(loc.lat, loc.lng, r.rlat, r.rlng);
    if (km > w.maxKm) continue;
    const fair = fairScore(r);
    if (fair < minFair) continue;
    const sc = scoreCandidate(me.elo, r.elo, fair, km, w.maxKm);
    out.push({
      request_id: r.rid,
      user: { id: r.uid, name: r.name, area: r.area, is_bot: !!r.is_bot, elo: r.elo, games: r.games, wins: r.wins, losses: r.losses, tier: elo.tier(r.elo),
        fair: { score: fair, label: fairLabel(fair), n: r.fp_n, tags: topTags(r.uid) } },
      window: { from: r.from_hour, to: r.to_hour }, overlap: { from: s, to: e },
      km: Math.round(km * 10) / 10, bearing: Math.round(bearing(loc.lat, loc.lng, r.rlat, r.rlng)),
      win_prob: Math.round(elo.expected(me.elo, r.elo) * 100),
      elo_diff: r.elo - me.elo,
      score: sc.total, parts: sc.parts,
    });
  }
  out.sort((a, b2) => b2.score - a.score || a.km - b2.km);
  return { me: { elo: me.elo, games: me.games, tier: elo.tier(me.elo) }, weights: W, candidates: out.slice(0, 30), date: w.date };
}

/** Usulan lapangan: venue terdekat dari titik tengah kedua pemain yang punya slot kosong di irisan waktu. */
function suggestCourts(u, b) {
  const rid = int(b.request_id, 1, 1e9, 'request_id');
  const req = q.get('SELECT * FROM requests WHERE id=?', rid);
  if (!req || req.status !== 'open' || req.user_id === u.id) throw new HttpError(404, 'Permintaan lawan tidak tersedia', 'not_found');
  const hours = int(b.hours ?? 1, 1, 3, 'Durasi');
  const loc = locOf(u, b);
  const from = b.from != null ? int(b.from, OPEN_HOUR, CLOSE_HOUR - 1, 'Jam mulai') : req.from_hour;
  const to = b.to != null ? int(b.to, OPEN_HOUR + 1, CLOSE_HOUR, 'Jam selesai') : req.to_hour;
  const s = Math.max(from, req.from_hour), e = Math.min(to, req.to_hour);
  const mid = { lat: (loc.lat + req.lat) / 2, lng: (loc.lng + req.lng) / 2 };
  const taken = {};
  for (const r of q.all('SELECT court_id,hour FROM slots WHERE date=?', req.date)) (taken[r.court_id] ||= new Set()).add(r.hour);
  const opts = [];
  for (const v of q.all('SELECT * FROM venues')) {
    const dMid = haversine(mid.lat, mid.lng, v.lat, v.lng);
    let best = null;
    for (const c of q.all('SELECT * FROM courts WHERE venue_id=? AND sport_id=?', v.id, req.sport_id)) {
      for (let h = s; h + hours <= e; h++) {
        if (slotInPast(req.date, h)) continue;
        let ok = true;
        for (let k = h; k < h + hours; k++) if (taken[c.id]?.has(k)) { ok = false; break; }
        if (!ok) continue;
        if (!best || h < best.hour || (h === best.hour && c.price < best.price)) best = { court_id: c.id, court: c.name, surface: c.surface, hour: h, price: c.price };
        break;
      }
    }
    if (best) opts.push({ venue: { id: v.id, name: v.name, area: v.area, hue: v.hue }, ...best, hours, total: best.price * hours,
      km_me: Math.round(haversine(loc.lat, loc.lng, v.lat, v.lng) * 10) / 10, km_opp: Math.round(haversine(req.lat, req.lng, v.lat, v.lng) * 10) / 10,
      _d: dMid });
  }
  opts.sort((a, b2) => a._d - b2._d || a.hour - b2.hour);
  return { date: req.date, options: opts.slice(0, 4).map(({ _d, ...o }) => o) };
}

// ---------- alur pertandingan ----------
function loadMatch(id) {
  const m = q.get('SELECT * FROM matches WHERE id=?', id);
  if (!m) throw new HttpError(404, 'Pertandingan tidak ditemukan', 'not_found');
  return m;
}
function mustBePlayer(m, userId) {
  if (m.p1 !== userId && m.p2 !== userId) throw new HttpError(404, 'Pertandingan tidak ditemukan', 'not_found');
}
const otherOf = (m, id) => (m.p1 === id ? m.p2 : m.p1);

function createChallenge(u, b) {
  const rid = int(b.request_id, 1, 1e9, 'request_id');
  const courtId = int(b.court_id, 1, 1e9, 'Lapangan');
  const start = int(b.start_hour, OPEN_HOUR, CLOSE_HOUR - 1, 'Jam mulai');
  const hours = int(b.hours ?? 1, 1, 3, 'Durasi');
  return tx(() => {
    const req = q.get('SELECT * FROM requests WHERE id=?', rid);
    if (!req || req.status !== 'open' || req.user_id === u.id) throw new HttpError(409, 'Lawan ini sudah tidak tersedia', 'unavailable');
    if (start < req.from_hour || start + hours > req.to_hour) throw new HttpError(400, 'Jam di luar waktu luang lawan', 'bad_input');
    const court = q.get('SELECT * FROM courts WHERE id=?', courtId);
    if (!court || court.sport_id !== req.sport_id) throw new HttpError(400, 'Lapangan tidak cocok dengan olahraganya', 'bad_input');
    myRating(u.id, req.sport_id);
    const bid = bookCourt(u.id, courtId, req.date, start, hours);
    const r = q.run("INSERT INTO matches(sport_id,p1,p2,request_id,booking_id,date,start_hour,hours,status) VALUES(?,?,?,?,?,?,?,?,'pending')",
      req.sport_id, u.id, req.user_id, rid, bid, req.date, start, hours);
    const mid = Number(r.lastInsertRowid);
    q.run('UPDATE bookings SET match_id=? WHERE id=?', mid, bid);
    q.run("UPDATE requests SET status='held' WHERE id=?", rid);
    const opp = q.get('SELECT is_bot FROM users WHERE id=?', req.user_id);
    if (opp.is_bot) acceptMatch(mid, req.user_id); // pemain simulasi (demo) otomatis menerima
    return mid;
  });
}
function acceptMatch(id, userId) {
  return tx(() => {
    const m = loadMatch(id); mustBePlayer(m, userId);
    if (m.p2 !== userId || m.status !== 'pending') throw new HttpError(409, 'Tantangan tidak bisa diterima', 'bad_state');
    q.run("UPDATE matches SET status='scheduled' WHERE id=?", id);
    q.run("UPDATE requests SET status='matched' WHERE id=?", m.request_id);
    q.run("UPDATE requests SET status='cancelled' WHERE user_id IN (?,?) AND sport_id=? AND date=? AND status='open'", m.p1, m.p2, m.sport_id, m.date);
  });
}
function reopenRequest(m) {
  const r = q.get('SELECT * FROM requests WHERE id=?', m.request_id);
  if (!r) return;
  q.run('UPDATE requests SET status=? WHERE id=?', slotInPast(r.date, r.to_hour - r.duration) ? 'cancelled' : 'open', r.id);
}
function declineMatch(id, userId) {
  return tx(() => {
    const m = loadMatch(id); mustBePlayer(m, userId);
    if (m.p2 !== userId || m.status !== 'pending') throw new HttpError(409, 'Tantangan tidak bisa ditolak', 'bad_state');
    q.run("UPDATE matches SET status='declined' WHERE id=?", id);
    releaseBooking(m.booking_id); reopenRequest(m);
  });
}
function cancelMatch(id, userId) {
  return tx(() => {
    const m = loadMatch(id); mustBePlayer(m, userId);
    if (m.status === 'pending' && m.p1 !== userId) throw new HttpError(409, 'Gunakan tombol tolak untuk tantangan masuk', 'bad_state');
    if (!['pending', 'scheduled'].includes(m.status)) throw new HttpError(409, 'Pertandingan tidak bisa dibatalkan', 'bad_state');
    // Batal mendadak (kurang dari 3 jam sebelum main) pada pertandingan terjadwal dihitung 1 bintang di fair play.
    const startsIn = (Date.parse(m.date + 'T00:00:00Z') - Date.parse(nowWIB().date + 'T00:00:00Z')) / 36e5 + m.start_hour - nowWIB().hour;
    const late = m.status === 'scheduled' && startsIn < 3 ? 1 : 0;
    if (late) q.run('UPDATE users SET fp_sum=fp_sum+1, fp_n=fp_n+1 WHERE id=?', userId);
    q.run("UPDATE matches SET status='cancelled', cancelled_by=?, late_cancel=? WHERE id=?", userId, late, id);
    releaseBooking(m.booking_id);
    if (m.p1 === userId) reopenRequest(m); else q.run("UPDATE requests SET status='cancelled' WHERE id=?", m.request_id);
    return { late_penalty: !!late };
  });
}
/** Tantangan 'pending' yang jam mainnya sudah lewat dibatalkan: slot lapangan dilepas, permintaan lawan ditutup. */
function expireStaleChallenges() {
  return tx(() => {
    let n = 0;
    for (const m of q.all("SELECT * FROM matches WHERE status='pending'")) {
      if (!slotInPast(m.date, m.start_hour)) continue;
      q.run("UPDATE matches SET status='declined' WHERE id=?", m.id);
      releaseBooking(m.booking_id);
      q.run("UPDATE requests SET status='cancelled' WHERE id=?", m.request_id);
      n++;
    }
    return n;
  });
}
function reportResult(id, userId, winnerId, score) {
  return tx(() => {
    const m = loadMatch(id); mustBePlayer(m, userId);
    if (m.status !== 'scheduled') throw new HttpError(409, 'Hasil hanya bisa dilaporkan untuk pertandingan terjadwal', 'bad_state');
    winnerId = int(winnerId, 1, 1e9, 'Pemenang');
    if (winnerId !== m.p1 && winnerId !== m.p2) throw new HttpError(400, 'Pemenang harus salah satu pemain', 'bad_input');
    const text = score == null || score === '' ? null : str(String(score), 1, 30, 'Skor');
    q.run("UPDATE matches SET status='awaiting_confirm', reported_by=?, winner_id=?, score_text=? WHERE id=? AND status='scheduled'", userId, winnerId, text, id);
    const other = q.get('SELECT * FROM users WHERE id=?', otherOf(m, userId));
    if (other.is_bot) confirmResult(id, other.id, true); // pemain simulasi otomatis setuju
  });
}
function confirmResult(id, userId, agree) {
  return tx(() => {
    const m = loadMatch(id); mustBePlayer(m, userId);
    if (m.status !== 'awaiting_confirm' || m.reported_by === userId) throw new HttpError(409, 'Tidak ada hasil yang perlu dikonfirmasi', 'bad_state');
    if (!agree) { q.run("UPDATE matches SET status='disputed' WHERE id=? AND status='awaiting_confirm'", id); return { status: 'disputed' }; }
    completeMatch(m);
    return { status: 'completed' };
  });
}
/** Elo hanya diterapkan sekali: UPDATE dijaga status 'awaiting_confirm'. */
function completeMatch(m) {
  const done = q.run("UPDATE matches SET status='completed' WHERE id=? AND status='awaiting_confirm'", m.id);
  if (Number(done.changes) !== 1) return;
  const r1 = q.get('SELECT * FROM ratings WHERE user_id=? AND sport_id=?', m.p1, m.sport_id);
  const r2 = q.get('SELECT * FROM ratings WHERE user_id=? AND sport_id=?', m.p2, m.sport_id);
  const s1 = m.winner_id === m.p1 ? 1 : 0;
  const { dA, dB } = elo.compute(r1.elo, r1.games, r2.elo, r2.games, s1);
  q.run('UPDATE ratings SET elo=?, games=games+1, wins=wins+?, losses=losses+? WHERE user_id=? AND sport_id=?', r1.elo + dA, s1, 1 - s1, m.p1, m.sport_id);
  q.run('UPDATE ratings SET elo=?, games=games+1, wins=wins+?, losses=losses+? WHERE user_id=? AND sport_id=?', r2.elo + dB, 1 - s1, s1, m.p2, m.sport_id);
  q.run('UPDATE matches SET e1_before=?, e2_before=?, e1_delta=?, e2_delta=? WHERE id=?', r1.elo, r2.elo, dA, dB, m.id);
  // Pemain simulasi (demo) memberi penilaian fair play otomatis ke lawan manusianya.
  for (const [botId, humanId] of [[m.p1, m.p2], [m.p2, m.p1]]) {
    const bot = q.get('SELECT is_bot FROM users WHERE id=?', botId), hum = q.get('SELECT is_bot FROM users WHERE id=?', humanId);
    if (bot.is_bot && !hum.is_bot) insertFairplay(m.id, botId, humanId, m.id % 3 === 0 ? 4 : 5, m.id % 3 === 0 ? ['komunikatif'] : ['sportif', 'tepat_waktu']);
  }
}

function insertFairplay(matchId, raterId, rateeId, stars, tags) {
  tags = [...new Set(tags)];
  let eff = stars;
  if (tags.includes('tidak_hadir')) eff = 1; else if (tags.includes('curang')) eff = Math.min(eff, 2);
  tx(() => {
    try {
      q.run('INSERT INTO fairplay(match_id,rater_id,ratee_id,stars,eff,tags) VALUES(?,?,?,?,?,?)', matchId, raterId, rateeId, stars, eff, tags.join(','));
    } catch (e) {
      if (/UNIQUE|constraint/i.test(String(e.message))) throw new HttpError(409, 'Kamu sudah menilai lawan di pertandingan ini', 'already_rated');
      throw e;
    }
    q.run('UPDATE users SET fp_sum=fp_sum+?, fp_n=fp_n+1 WHERE id=?', eff, rateeId);
  });
}
function rateFairplay(id, userId, stars, tags) {
  const m = loadMatch(id); mustBePlayer(m, userId);
  if (!['completed', 'disputed'].includes(m.status)) throw new HttpError(409, 'Penilaian dibuka setelah pertandingan selesai', 'bad_state');
  stars = int(stars, 1, 5, 'Bintang');
  if (!Array.isArray(tags)) tags = [];
  tags = tags.filter((t) => TAGS_POS.includes(t) || TAGS_NEG.includes(t));
  insertFairplay(id, userId, otherOf(m, userId), stars, tags); // ratee selalu lawan → tidak bisa menilai diri sendiri
}

function matchesOf(userId) {
  const rows = q.all(`SELECT m.*, s.key skey, s.name sname, s.icon, b.total, c.name cname, v.name vname, v.area varea, v.hue
    FROM matches m JOIN sports s ON s.id=m.sport_id LEFT JOIN bookings b ON b.id=m.booking_id
    LEFT JOIN courts c ON c.id=b.court_id LEFT JOIN venues v ON v.id=c.venue_id
    WHERE m.p1=? OR m.p2=? ORDER BY m.date DESC, m.start_hour DESC, m.id DESC`, userId, userId);
  return rows.map((m) => {
    const oppId = otherOf(m, userId);
    const opp = q.get('SELECT * FROM users WHERE id=?', oppId);
    const oppR = q.get('SELECT elo FROM ratings WHERE user_id=? AND sport_id=?', oppId, m.sport_id);
    const rated = !!q.get('SELECT 1 x FROM fairplay WHERE match_id=? AND rater_id=?', m.id, userId);
    const mine = m.p1 === userId;
    return {
      id: m.id, status: m.status, date: m.date, start_hour: m.start_hour, hours: m.hours,
      sport: m.skey, sport_name: m.sname, icon: m.icon, venue: m.vname, area: m.varea, court: m.cname, hue: m.hue,
      total: m.total, share: m.total ? Math.ceil(m.total / 2) : null,
      opponent: { ...publicUser(opp), elo: oppR ? oppR.elo : null, tier: oppR ? elo.tier(oppR.elo) : null },
      i_challenged: mine, winner_id: m.winner_id, i_won: m.winner_id ? m.winner_id === userId : null, score: m.score_text,
      elo_before: mine ? m.e1_before : m.e2_before, elo_delta: mine ? m.e1_delta : m.e2_delta,
      late_cancel: !!m.late_cancel, cancelled_by_me: m.cancelled_by === userId,
      can_respond: m.status === 'pending' && m.p2 === userId,
      can_withdraw: m.status === 'pending' && m.p1 === userId,
      can_cancel: m.status === 'scheduled',
      can_report: m.status === 'scheduled',
      can_confirm: m.status === 'awaiting_confirm' && m.reported_by !== userId,
      waiting_confirm: m.status === 'awaiting_confirm' && m.reported_by === userId,
      can_rate: ['completed', 'disputed'].includes(m.status) && !rated,
    };
  });
}

// ---------- peringkat & profil ----------
function leaderboard(sportKey, userId) {
  const sp = sportByKey(sportKey);
  const rows = q.all(`SELECT u.id, u.name, u.area, u.is_bot, u.fp_sum, u.fp_n, r.elo, r.games, r.wins, r.losses
    FROM ratings r JOIN users u ON u.id=r.user_id WHERE r.sport_id=? ORDER BY r.elo DESC, r.games DESC, u.id LIMIT 50`, sp.id);
  return rows.map((r, i) => ({ rank: i + 1, id: r.id, name: r.name, area: r.area, is_bot: !!r.is_bot, elo: r.elo, tier: elo.tier(r.elo),
    games: r.games, wins: r.wins, losses: r.losses, fair: fairScore(r), me: r.id === userId }));
}
function profile(id) {
  const u = q.get('SELECT * FROM users WHERE id=?', id);
  if (!u) throw new HttpError(404, 'Pengguna tidak ditemukan', 'not_found');
  return { ...publicUser(u), ratings: ratingsOf(u.id), tags: topTags(u.id, 6),
    matches_played: q.get("SELECT COUNT(*) n FROM matches WHERE (p1=? OR p2=?) AND status='completed'", id, id).n };
}

function meta() {
  const n = nowWIB();
  return {
    today: n.date, hour: n.hour, open_hour: OPEN_HOUR, close_hour: CLOSE_HOUR, weights: W,
    sports: q.all('SELECT key,name,icon,unit FROM sports ORDER BY id'),
    areas: Object.entries(AREAS).map(([name, [lat, lng]]) => ({ name, lat, lng })),
    tags: { positive: TAGS_POS.map((t) => ({ key: t, label: TAG_LABEL[t] })), negative: TAGS_NEG.map((t) => ({ key: t, label: TAG_LABEL[t] })) },
    levels: Object.entries(elo.START).map(([key, start]) => ({ key, start })),
    stats: {
      venues: q.get('SELECT COUNT(*) n FROM venues').n, courts: q.get('SELECT COUNT(*) n FROM courts').n,
      players: q.get('SELECT COUNT(*) n FROM users').n, open: q.get("SELECT COUNT(*) n FROM requests WHERE status='open'").n,
    },
  };
}

module.exports = {
  fairScore, fairLabel, scoreCandidate, register, login, createSession, userFromToken, destroySession, meView, publicUser, updateProfile, setLevel,
  searchCourts, bookCourt, myBookings, cancelBooking, createRequest, myRequests, cancelRequest, searchOpponents, suggestCourts,
  createChallenge, acceptMatch, declineMatch, cancelMatch, expireStaleChallenges, reportResult, confirmResult, rateFairplay, matchesOf,
  leaderboard, profile, meta, sportByKey, courtsView, hashPassword, W,
};
