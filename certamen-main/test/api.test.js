'use strict';
// Tes end-to-end alur API: daftar → booking → double booking → cari lawan → tantang → hasil → Elo → fair play.
process.env.DB_PATH = ':memory:';
const assert = require('node:assert/strict');
const server = require('../server');
const elo = require('../lib/elo');

let base;
function client() {
  let cookie = '';
  return async (method, url, body) => {
    const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => null) };
  };
}
let passed = 0;
const ok = (name) => { passed++; console.log('  ✓ ' + name); };

(async () => {
  await new Promise((r) => server.listen(0, r));
  base = 'http://localhost:' + server.address().port;
  const meta = (await client()('GET', '/api/meta')).data;
  const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

  // --- akun ---
  const A = client(), B = client(), C = client();
  let r = await A('POST', '/api/auth/register', { name: 'Penguji A', email: 'a@test.id', password: 'rahasia123', area: 'Kemang', levels: { badminton: 'menengah' } });
  assert.equal(r.status, 200); assert.equal(r.data.ratings[0].elo, 1200); ok('register + rating awal 1200');
  r = await A('POST', '/api/auth/register', { name: 'X', email: 'a@test.id', password: 'rahasia123', area: 'Kemang' });
  assert.equal(r.status, 400); // nama pendek
  r = await B('POST', '/api/auth/register', { name: 'Penguji B', email: 'a@test.id', password: 'rahasia123', area: 'Kemang' });
  assert.equal(r.status, 409); ok('email duplikat ditolak (409)');
  r = await B('POST', '/api/auth/register', { name: 'Penguji B', email: 'b@test.id', password: 'rahasia123', area: 'Senayan', levels: { badminton: 'mahir' } });
  assert.equal(r.data.ratings[0].elo, 1400);
  await C('POST', '/api/auth/register', { name: 'Penguji C', email: 'c@test.id', password: 'rahasia123', area: 'Tebet' });
  r = await client()('POST', '/api/bookings', { court_id: 1, date: meta.today, start_hour: 20, hours: 1 });
  assert.equal(r.status, 401); ok('endpoint terlindungi tanpa login (401)');
  r = await client()('POST', '/api/auth/login', { email: 'a@test.id', password: 'salah-salah' });
  assert.equal(r.status, 401); ok('login salah ditolak');

  // --- booking & double booking ---
  const day = addDays(meta.today, 2);
  const search = (await A('GET', `/api/courts/search?sport=badminton&date=${day}`)).data;
  assert.ok(search.length > 0 && search[0].km <= search[search.length - 1].km); ok('pencarian lapangan terurut jarak');
  const court = search[0].courts.find((c) => c.hours.find((h) => h.hour === 10).free && c.hours.find((h) => h.hour === 11).free);
  r = await A('POST', '/api/bookings', { court_id: court.id, date: day, start_hour: 10, hours: 2 });
  assert.equal(r.status, 200); ok('booking 2 jam berhasil');
  r = await B('POST', '/api/bookings', { court_id: court.id, date: day, start_hour: 10, hours: 1 });
  assert.equal(r.status, 409); ok('double booking (jam sama) → 409');
  r = await B('POST', '/api/bookings', { court_id: court.id, date: day, start_hour: 9, hours: 2 });
  assert.equal(r.status, 409); ok('double booking (irisan 9–11 vs 10–12) → 409');
  r = await B('POST', '/api/bookings', { court_id: court.id, date: day, start_hour: 12, hours: 1 });
  assert.equal(r.status, 200); ok('jam bersebelahan (12:00) tetap bisa dipesan');
  r = await A('POST', '/api/bookings', { court_id: court.id, date: meta.today, start_hour: meta.hour, hours: 1 });
  assert.equal(r.status, 400); ok('booking jam yang sudah lewat ditolak');
  const bk = (await A('GET', '/api/bookings')).data;
  r = await A('POST', `/api/bookings/${bk[0].id}/cancel`, {});
  assert.equal(r.status, 200);
  r = await B('POST', '/api/bookings', { court_id: court.id, date: day, start_hour: 10, hours: 1 });
  assert.equal(r.status, 200); ok('slot terbuka lagi setelah dibatalkan');

  // --- cari lawan (bot simulasi) ---
  let found = null, searchDate;
  for (let i = 0; i < 7 && !found; i++) {
    searchDate = addDays(meta.today, i);
    const s = await A('POST', '/api/matchmaking/search', { sport: 'badminton', date: searchDate, from: 8, to: 23, duration: 1, maxKm: 40, minFair: 0 });
    if (s.status === 200 && s.data.candidates.length) found = s.data;
  }
  assert.ok(found, 'harus ada kandidat');
  const cands = found.candidates;
  for (let i = 1; i < cands.length; i++) assert.ok(cands[i - 1].score >= cands[i].score);
  const c0 = cands[0];
  const expectScore = 45 * Math.max(0, 1 - Math.abs(1200 - c0.user.elo) / 400) + 25 * (c0.user.fair.score / 100) + 30 * Math.max(0, 1 - c0.km / 40);
  assert.ok(Math.abs(expectScore - c0.score) < 0.6, `skor ${c0.score} vs ${expectScore}`);
  assert.equal(c0.win_prob, Math.round(elo.expected(1200, c0.user.elo) * 100)); ok(`ranking & skor kecocokan sesuai rumus (${cands.length} kandidat)`);
  const strict = (await A('POST', '/api/matchmaking/search', { sport: 'badminton', date: searchDate, from: 8, to: 23, duration: 1, maxKm: 40, minFair: 95 })).data;
  assert.ok(strict.candidates.every((c) => c.user.fair.score >= 95)); ok('filter fair play minimum bekerja');
  const near = (await A('POST', '/api/matchmaking/search', { sport: 'badminton', date: searchDate, from: 8, to: 23, duration: 1, maxKm: 1 })).data;
  assert.ok(near.candidates.every((c) => c.km <= 1)); ok('filter jarak maksimum bekerja');

  // --- tantang bot ---
  const sug = (await A('POST', '/api/matchmaking/suggest', { request_id: c0.request_id, hours: 1, from: 8, to: 23 })).data;
  assert.ok(sug.options.length > 0); const opt = sug.options[0];
  r = await A('POST', '/api/matches', { request_id: c0.request_id, court_id: opt.court_id, start_hour: opt.hour, hours: 1 });
  assert.equal(r.status, 200); const mid = r.data.id;
  let ms = (await A('GET', '/api/matches')).data; assert.equal(ms.find((m) => m.id === mid).status, 'scheduled'); ok('tantangan ke pemain simulasi langsung terjadwal');
  r = await A('POST', '/api/matches', { request_id: c0.request_id, court_id: opt.court_id, start_hour: opt.hour, hours: 1 });
  assert.equal(r.status, 409); ok('lawan yang sama tidak bisa ditantang dua kali');
  r = await C('POST', `/api/matches/${mid}/result`, { winner_id: 1 }); assert.equal(r.status, 404); ok('non-peserta tidak bisa lapor hasil (404)');
  const meA = (await A('GET', '/api/me')).data;
  const oppBefore = (await A('GET', `/api/users/${c0.user.id}`)).data.ratings.find((x) => x.sport === 'badminton');
  r = await A('POST', `/api/matches/${mid}/result`, { winner_id: meA.id, score: '21-15, 21-18' });
  assert.equal(r.status, 200);
  ms = (await A('GET', '/api/matches')).data; const m = ms.find((x) => x.id === mid);
  assert.equal(m.status, 'completed');
  const exp = elo.compute(1200, 0, oppBefore.elo, oppBefore.games, 1);
  assert.equal(m.elo_delta, exp.dA); assert.equal(m.elo_before, 1200);
  const meAfter = (await A('GET', '/api/me')).data.ratings.find((x) => x.sport === 'badminton');
  assert.equal(meAfter.elo, 1200 + exp.dA); assert.equal(meAfter.games, 1); assert.equal(meAfter.wins, 1);
  const oppAfter = (await A('GET', `/api/users/${c0.user.id}`)).data.ratings.find((x) => x.sport === 'badminton');
  assert.equal(oppAfter.elo, oppBefore.elo + exp.dB); assert.equal(oppAfter.games, oppBefore.games + 1);
  ok(`Elo tepat sesuai rumus: kamu ${exp.dA >= 0 ? '+' : ''}${exp.dA}, lawan ${exp.dB >= 0 ? '+' : ''}${exp.dB}`);
  r = await A('POST', `/api/matches/${mid}/confirm`, { agree: true }); assert.equal(r.status, 409);
  r = await A('POST', `/api/matches/${mid}/result`, { winner_id: meA.id }); assert.equal(r.status, 409);
  assert.equal((await A('GET', '/api/me')).data.ratings.find((x) => x.sport === 'badminton').elo, 1200 + exp.dA); ok('hasil ganda/konfirmasi ulang tidak mengubah Elo lagi');

  // --- fair play ---
  r = await A('POST', `/api/matches/${mid}/fairplay`, { stars: 5, tags: ['sportif', 'tepat_waktu', 'tag-ngawur'] }); assert.equal(r.status, 200);
  r = await A('POST', `/api/matches/${mid}/fairplay`, { stars: 1, tags: ['kasar'] }); assert.equal(r.status, 409); ok('penilaian fair play kedua ditolak (409)');
  r = await C('POST', `/api/matches/${mid}/fairplay`, { stars: 1 }); assert.equal(r.status, 404); ok('non-peserta tidak bisa menilai');
  r = await A('POST', `/api/matches/${mid}/fairplay`, { stars: 9 }); assert.ok([400, 409].includes(r.status));
  const oppFair = (await A('GET', `/api/users/${c0.user.id}`)).data;
  assert.ok(oppFair.tags.some((t) => t.tag === 'sportif'));
  assert.ok((await A('GET', '/api/me')).data.fair.n >= 1); ok('bintang & tag masuk ke profil; pemain simulasi menilai balik');

  // --- manusia vs manusia: tantang → terima → hasil → sengketa ---
  const bDay = addDays(meta.today, 3);
  r = await B('POST', '/api/requests', { sport: 'badminton', date: bDay, from: 9, to: 14, duration: 1, maxKm: 40 }); assert.equal(r.status, 200);
  const s2 = (await A('POST', '/api/matchmaking/search', { sport: 'badminton', date: bDay, from: 9, to: 14, duration: 1, maxKm: 40 })).data;
  const bc = s2.candidates.find((c) => !c.user.is_bot); assert.ok(bc);
  const sg = (await A('POST', '/api/matchmaking/suggest', { request_id: bc.request_id, hours: 1, from: 9, to: 14 })).data.options[0];
  r = await A('POST', '/api/matches', { request_id: bc.request_id, court_id: sg.court_id, start_hour: sg.hour, hours: 1 });
  assert.equal(r.status, 200); const hm = r.data.id;
  let bm = (await B('GET', '/api/matches')).data.find((x) => x.id === hm);
  assert.equal(bm.status, 'pending'); assert.ok(bm.can_respond); ok('tantangan ke manusia menunggu persetujuan');
  r = await A('POST', `/api/matches/${hm}/respond`, { accept: true }); assert.equal(r.status, 404 === r.status ? 404 : r.status); assert.notEqual(r.status, 200); ok('penantang tidak bisa menerima tantangannya sendiri');
  r = await B('POST', `/api/matches/${hm}/respond`, { accept: true }); assert.equal(r.status, 200);
  const bMe = (await B('GET', '/api/me')).data, aMe0 = (await A('GET', '/api/me')).data.ratings[0].elo;
  r = await A('POST', `/api/matches/${hm}/result`, { winner_id: meA.id, score: '21-10' }); assert.equal(r.status, 200);
  r = await A('POST', `/api/matches/${hm}/confirm`, { agree: true }); assert.equal(r.status, 409); ok('pelapor tidak bisa mengonfirmasi hasilnya sendiri');
  r = await B('POST', `/api/matches/${hm}/confirm`, { agree: false }); assert.equal(r.data.status, 'disputed');
  assert.equal((await A('GET', '/api/me')).data.ratings[0].elo, aMe0);
  assert.equal((await B('GET', '/api/me')).data.ratings[0].elo, bMe.ratings[0].elo); ok('hasil disengketakan → rating tidak berubah');
  r = await B('POST', `/api/matches/${hm}/fairplay`, { stars: 2, tags: ['curang'] }); assert.equal(r.status, 200);
  const aFair = (await A('GET', '/api/me')).data.fair; assert.ok(aFair.score < 92); ok('penilaian negatif menurunkan skor fair play');

  // --- batas input ---
  r = await A('POST', '/api/requests', { sport: 'badminton', date: 'bukan-tanggal', from: 9, to: 14 }); assert.equal(r.status, 400);
  r = await A('POST', '/api/matchmaking/search', { sport: 'catur', date: meta.today, from: 9, to: 14 }); assert.equal(r.status, 400); ok('validasi input');
  const bad = await fetch(base + '/%2e%2e/%2e%2e/etc/passwd'); assert.ok(!(await bad.text()).includes('root:'));
  const bad2 = await fetch(base + '/..%2f..%2fserver.js'); assert.ok(!(await bad2.text()).includes('createServer'));
  const bad3 = await fetch(base + '/..%2f..%2flib%2fdb.js'); assert.ok(!(await bad3.text()).includes('DatabaseSync')); ok('path traversal diblokir');
  const form = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=a' });
  assert.equal(form.status, 415); ok('POST non-JSON ditolak (CSRF)');

  // --- tantangan kedaluwarsa ---
  {
    const D = require('../lib/domain'), { q } = require('../lib/db');
    const ua = D.login('a@test.id', 'rahasia123'), uc = D.login('c@test.id', 'rahasia123');
    const day = addDays(meta.today, 5);
    const rid = D.createRequest(uc, { sport: 'badminton', date: day, from: 18, to: 21 });
    const mid = D.createChallenge(ua, { request_id: rid, court_id: 1, start_hour: 18, hours: 1 });
    assert.equal(D.expireStaleChallenges(), 0); // belum lewat → tidak disentuh
    q.run('UPDATE matches SET date=? WHERE id=?', addDays(meta.today, -2), mid);
    assert.equal(D.expireStaleChallenges(), 1);
    assert.equal(q.get('SELECT status FROM matches WHERE id=?', mid).status, 'declined');
    assert.equal(q.get('SELECT COUNT(*) n FROM slots WHERE booking_id=(SELECT booking_id FROM matches WHERE id=?)', mid).n, 0);
    assert.equal(q.get('SELECT status FROM requests WHERE id=?', rid).status, 'cancelled'); ok('tantangan pending kedaluwarsa dilepas');
  }

  console.log(`\nSemua ${passed} pemeriksaan lolos.`);
  server.close(); process.exit(0);
})().catch((e) => { console.error('\nGAGAL:', e); process.exit(1); });
