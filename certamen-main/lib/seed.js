'use strict';
// Data awal (venue, lapangan, pemain simulasi) + penyegaran data dinamis agar demo selalu terisi.
const { tx, q } = require('./db');
const { nowWIB, addDays, slotInPast, AREAS } = require('./util');
const { hashPassword } = require('./domain');

const SPORTS = [
  ['badminton', 'Badminton', '🏸', 'pemain'],
  ['futsal', 'Futsal', '⚽', 'tim (kapten)'],
  ['padel', 'Padel', '🎾', 'pemain'],
  ['tenis', 'Tenis', '🥎', 'pemain'],
  ['basket', 'Basket', '🏀', 'tim (kapten)'],
];
const k = (n) => n * 1000;
// [nama, area, lat, lng, alamat, fasilitas, [[olahraga, jumlah, harga/jam, permukaan], ...]]
const VENUES = [
  ['Arena Senayan Prima', 'Senayan', -6.2262, 106.8021, 'Jl. Asia Afrika No. 18', 'Parkir luas,Kantin,Musala,Shower', [['badminton', 4, k(70), 'Karpet vinyl'], ['futsal', 2, k(220), 'Sintetis'], ['basket', 1, k(160), 'Parket']]],
  ['Kemang Sport Hub', 'Kemang', -6.2631, 106.8139, 'Jl. Kemang Raya No. 21', 'Kafe,Loker,Wi-Fi,Shower', [['badminton', 3, k(85), 'Karpet vinyl'], ['padel', 2, k(380), 'Rumput sintetis'], ['tenis', 2, k(150), 'Hard court']]],
  ['Kelapa Gading Court Club', 'Kelapa Gading', -6.1572, 106.9087, 'Jl. Boulevard Barat No. 7', 'Parkir luas,Kantin,Musala', [['futsal', 3, k(200), 'Sintetis'], ['badminton', 4, k(65), 'Karpet vinyl'], ['basket', 1, k(140), 'Semen halus']]],
  ['BSD Active Center', 'BSD City', -6.3022, 106.6528, 'Jl. Pahlawan Seribu No. 3', 'Parkir luas,Kafe,Shower,Toko perlengkapan', [['tenis', 3, k(120), 'Hard court'], ['padel', 2, k(320), 'Rumput sintetis'], ['badminton', 3, k(60), 'Karpet vinyl']]],
  ['Tebet Raya Sportindo', 'Tebet', -6.2299, 106.8531, 'Jl. Tebet Raya No. 55', 'Kantin,Musala,Loker', [['badminton', 5, k(55), 'Karpet vinyl'], ['futsal', 2, k(170), 'Sintetis']]],
  ['Depok Smash Arena', 'Depok', -6.3921, 106.8248, 'Jl. Margonda Raya No. 120', 'Parkir luas,Kantin,Musala', [['badminton', 4, k(50), 'Karpet vinyl'], ['futsal', 2, k(150), 'Sintetis'], ['basket', 1, k(120), 'Semen halus']]],
  ['PIK Padel Garden', 'Pantai Indah Kapuk', -6.1093, 106.7391, 'Jl. Pantai Indah Utara No. 9', 'Kafe,Wi-Fi,Shower,AC', [['padel', 4, k(400), 'Rumput sintetis'], ['tenis', 1, k(180), 'Hard court']]],
  ['Cibubur Champion Dome', 'Cibubur', -6.3688, 106.8934, 'Jl. Alternatif Cibubur No. 14', 'Parkir luas,Kantin,Shower', [['futsal', 3, k(190), 'Sintetis'], ['basket', 2, k(150), 'Parket'], ['badminton', 2, k(60), 'Karpet vinyl']]],
  ['Bintaro Sport Dome', 'Bintaro', -6.2688, 106.7276, 'Jl. Bintaro Utama No. 30', 'Parkir luas,Kafe,Loker,AC', [['badminton', 4, k(70), 'Karpet vinyl'], ['tenis', 2, k(130), 'Hard court'], ['padel', 1, k(300), 'Rumput sintetis']]],
  ['Kuningan Rooftop Court', 'Kuningan', -6.2352, 106.8283, 'Jl. HR Rasuna Said Kav. 5', 'Kafe,Shower,Wi-Fi,AC', [['padel', 2, k(420), 'Rumput sintetis'], ['futsal', 1, k(260), 'Sintetis']]],
  ['Bekasi Galaxy Sport', 'Bekasi', -6.2412, 106.9921, 'Jl. Ahmad Yani No. 88', 'Parkir luas,Kantin,Musala', [['futsal', 3, k(160), 'Sintetis'], ['badminton', 3, k(55), 'Karpet vinyl'], ['basket', 1, k(130), 'Semen halus']]],
  ['Tangerang Citra Arena', 'Tangerang', -6.1801, 106.6309, 'Jl. Jenderal Sudirman No. 41', 'Parkir luas,Kantin,Shower', [['badminton', 3, k(55), 'Karpet vinyl'], ['futsal', 2, k(155), 'Sintetis'], ['tenis', 1, k(110), 'Hard court']]],
];

// [nama, area, {olahraga: elo}, rata-rata bintang fair play, jumlah penilaian]
const BOTS = [
  ['Dimas Aryanto', 'Tebet', { badminton: 1320, futsal: 1180 }, 4.8, 40],
  ['Nadia Putri', 'Kemang', { badminton: 1215, padel: 1240, tenis: 1100 }, 4.9, 28],
  ['Bagas Wicaksono', 'Senayan', { futsal: 1390, basket: 1260 }, 4.4, 52],
  ['Rina Kusuma', 'Kelapa Gading', { badminton: 1105, padel: 1180 }, 4.7, 17],
  ['Fajar Nugroho', 'BSD City', { tenis: 1330, padel: 1290, badminton: 1250 }, 4.6, 33],
  ['Sinta Maharani', 'Bintaro', { badminton: 1460, tenis: 1210 }, 4.9, 61],
  ['Yoga Pratama', 'Depok', { futsal: 1120, basket: 1090 }, 3.2, 21],
  ['Kevin Santoso', 'Pantai Indah Kapuk', { padel: 1410, tenis: 1380 }, 4.5, 44],
  ['Alya Rahma', 'Menteng', { badminton: 980, padel: 1010 }, 4.8, 9],
  ['Rizky Hidayat', 'Cibubur', { futsal: 1260, basket: 1330 }, 4.1, 36],
  ['Maya Anggraini', 'Kuningan', { tenis: 1180, badminton: 1295 }, 4.9, 25],
  ['Eko Prasetyo', 'Bekasi', { futsal: 1480, badminton: 1160 }, 3.8, 48],
  ['Tania Lestari', 'Tangerang', { padel: 1125, badminton: 1030 }, 4.6, 12],
  ['Bima Saputra', 'Senayan', { basket: 1510, futsal: 1330 }, 4.7, 70],
  ['Citra Dewi', 'Kemang', { tenis: 1520, padel: 1450 }, 4.8, 58],
  ['Hendra Gunawan', 'Tebet', { badminton: 1590, basket: 1180 }, 2.9, 30],
  ['Putra Mahendra', 'Menteng', { badminton: 1240, futsal: 1210, tenis: 1260 }, 4.5, 22],
  ['Larasati Wulan', 'Bintaro', { badminton: 1180, padel: 1220 }, 4.8, 19],
];

function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function seedStatic() {
  // Database lama yang sudah berisi akun demo ikut diperbarui namanya (tanpa menghapus data).
  q.run("UPDATE users SET name = 'Naufal Aryanova' WHERE email = 'demo@smartcourt.id' AND name <> 'Naufal Aryanova'");
  if (q.get('SELECT COUNT(*) n FROM sports').n > 0) return;
  tx(() => {
    SPORTS.forEach(([key, name, icon, unit], i) => q.run('INSERT INTO sports(id,key,name,icon,unit) VALUES(?,?,?,?,?)', i + 1, key, name, icon, unit));
    const sid = Object.fromEntries(SPORTS.map((s, i) => [s[0], i + 1]));
    VENUES.forEach(([name, area, lat, lng, addr, am, courts], i) => {
      const vid = Number(q.run('INSERT INTO venues(name,area,address,lat,lng,hue,amenities) VALUES(?,?,?,?,?,?,?)', name, area, addr + ', ' + area, lat, lng, (i * 31 + 150) % 360, am).lastInsertRowid);
      for (const [sp, n, price, surface] of courts) for (let c = 1; c <= n; c++) q.run('INSERT INTO courts(venue_id,sport_id,name,price,surface) VALUES(?,?,?,?,?)', vid, sid[sp], `Lapangan ${c}`, price, surface);
    });
    const r = rng('bots');
    BOTS.forEach(([name, area, elos, avg, n], i) => {
      const [lat, lng] = AREAS[area];
      const tagSeed = avg >= 4.5 ? `sportif:${Math.round(n * 0.6)},tepat_waktu:${Math.round(n * 0.45)},komunikatif:${Math.round(n * 0.2)}`
        : avg >= 3.6 ? `sportif:${Math.round(n * 0.4)},telat:${Math.round(n * 0.25)},komunikatif:${Math.round(n * 0.2)}`
        : `telat:${Math.round(n * 0.4)},kasar:${Math.round(n * 0.25)},curang:${Math.round(n * 0.1)}`;
      const uid = Number(q.run('INSERT INTO users(name,email,area,lat,lng,is_bot,fp_sum,fp_n,tag_seed) VALUES(?,?,?,?,?,1,?,?,?)',
        name, `pemain${i + 1}@sim.smartcourt.local`, area, lat + (r() - 0.5) * 0.03, lng + (r() - 0.5) * 0.03, avg * n, n, tagSeed).lastInsertRowid);
      for (const [sp, e] of Object.entries(elos)) {
        const games = 8 + Math.floor(r() * 40);
        const p = Math.min(0.85, Math.max(0.15, 0.5 + (e - 1200) / 1000));
        const wins = Math.round(games * p);
        q.run('INSERT INTO ratings(user_id,sport_id,elo,games,wins,losses) VALUES(?,?,?,?,?,?)', uid, sid[sp], e, games, wins, games - wins);
      }
    });
    // Akun demo
    const { salt, hash } = hashPassword('demo1234');
    const [lat, lng] = AREAS['Kemang'];
    const demo = Number(q.run('INSERT INTO users(name,email,pass_hash,salt,area,lat,lng,fp_sum,fp_n,tag_seed) VALUES(?,?,?,?,?,?,?,?,?,?)',
      'Naufal Aryanova', 'demo@smartcourt.id', hash, salt, 'Kemang', lat, lng, 4.7 * 12, 12, 'sportif:8,tepat_waktu:6').lastInsertRowid);
    q.run('INSERT INTO ratings(user_id,sport_id,elo,games,wins,losses) VALUES(?,?,?,?,?,?)', demo, sid.badminton, 1260, 14, 8, 6);
    q.run('INSERT INTO ratings(user_id,sport_id,elo,games,wins,losses) VALUES(?,?,?,?,?,?)', demo, sid.padel, 1150, 4, 2, 2);
    q.run('INSERT INTO ratings(user_id,sport_id,elo,games,wins,losses) VALUES(?,?,?,?,?,?)', demo, sid.futsal, 1200, 0, 0, 0);
  });
}

/** Dipanggil saat boot & tiap jam: permintaan sparring pemain simulasi + keterisian lapangan relatif terhadap hari ini. */
function refreshDynamic() {
  const now = nowWIB();
  const r = rng('dyn' + now.date + Math.floor(now.hour / 6));
  tx(() => {
    const bots = q.all('SELECT * FROM users WHERE is_bot=1');
    const botIds = bots.map((b) => b.id);
    q.run(`DELETE FROM requests WHERE status='open' AND user_id IN (${botIds.join(',')})`);
    for (const b of bots) {
      const rs = q.all('SELECT sport_id FROM ratings WHERE user_id=?', b.id);
      const used = new Set();
      const want = 4 + Math.floor(r() * 3);
      for (let tries = 0; tries < 12 && used.size < want; tries++) {
        const sport = rs[Math.floor(r() * rs.length)].sport_id;
        const date = addDays(now.date, Math.floor(r() * 6));
        if (used.has(sport + date)) continue;
        const dow = new Date(date + 'T00:00:00Z').getUTCDay();
        const weekend = dow === 0 || dow === 6;
        const from = weekend ? 8 + Math.floor(r() * 9) : 16 + Math.floor(r() * 4);
        const to = Math.min(23, from + 3 + Math.floor(r() * 2));
        const duration = r() < 0.3 ? 2 : 1;
        if (slotInPast(date, to - duration)) continue;
        used.add(sport + date);
        q.run('INSERT INTO requests(user_id,sport_id,date,from_hour,to_hour,duration,max_km,lat,lng) VALUES(?,?,?,?,?,?,?,?,?)',
          b.id, sport, date, from, to, duration, 12 + Math.floor(r() * 19), b.lat, b.lng);
      }
    }
    // Keterisian lapangan acak (booking "seed" milik pemain simulasi), tidak menyentuh booking nyata.
    q.run('DELETE FROM slots WHERE booking_id IN (SELECT id FROM bookings WHERE seed=1 AND match_id IS NULL)');
    q.run('DELETE FROM bookings WHERE seed=1 AND match_id IS NULL');
    const courts = q.all('SELECT id, price FROM courts');
    for (let d = 0; d < 8; d++) {
      const date = addDays(now.date, d);
      for (const c of courts) {
        for (let h = 17; h < 23; h++) {
          if (r() > 0.22 || slotInPast(date, h)) continue;
          if (q.get('SELECT 1 x FROM slots WHERE court_id=? AND date=? AND hour=?', c.id, date, h)) continue;
          const bid = Number(q.run('INSERT INTO bookings(court_id,user_id,date,start_hour,hours,total,seed) VALUES(?,?,?,?,1,?,1)', c.id, botIds[0], date, h, c.price).lastInsertRowid);
          q.run('INSERT INTO slots(court_id,date,hour,booking_id) VALUES(?,?,?,?)', c.id, date, h, bid);
        }
      }
    }
    q.run("DELETE FROM sessions WHERE expires < ?", Date.now());
  });
}

module.exports = { seedStatic, refreshDynamic };
