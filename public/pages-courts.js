'use strict';
// Beranda, pencarian lapangan, dan daftar booking.

// ===== Beranda =====
SC.routes['/'] = async () => {
  const m = SC.meta, w = m.weights;
  const sports = m.sports.map((s) => `<a class="card sport-tile" href="#/courts?sport=${s.key}">${SC.ico(s.key, 'xl')}<b>${esc(s.name)}</b></a>`).join('');
  SC.view(`
  <section class="hero">
    <div>
      <h1>Main lebih sering.<br><span class="hl">Lawan yang pas.</span></h1>
      <p class="lead">Pesan lapangan olahraga favoritmu, lalu biarkan algoritma kami mencarikan lawan sparring dengan <b>rating Elo setara</b>, <b>riwayat fair play bersih</b>, dan <b>lokasi terdekat</b>.</p>
      <div class="cta"><a class="btn primary lg" href="#/sparring">Cari lawan sparring</a><a class="btn lg" href="#/courts">Pesan lapangan</a></div>
      <p class="stats"><b class="num">${m.stats.venues}</b> venue · <b class="num">${m.stats.courts}</b> lapangan · <b class="num">${m.stats.players}</b> pemain · <b class="num">${m.stats.open}</b> sparring terbuka</p>
    </div>
    <div class="hero-art" aria-hidden="true">
      <svg class="court" viewBox="0 0 400 410" preserveAspectRatio="xMidYMid slice"><g class="court-line"><rect x="40" y="40" width="320" height="330" rx="6"/><path d="M200 40v330M40 120h320M40 290h320M120 120v170M280 120v170"/><circle cx="200" cy="205" r="34"/></g></svg>
      <div class="float f1"><span class="tag">Contoh hasil pencarian</span>
        <div class="mini-row"><span class="av" style="background:hsl(190 52% 29%)">NP</span><div style="flex:1"><b>Nadia P.</b> <span class="tier">Amatir</span><div class="muted small">Elo 1215 · 2,1 km · Fair play 96</div></div><div style="text-align:right"><b class="hl num" style="font-size:1.6rem">92</b><div class="muted small">kecocokan</div></div></div></div>
      <div class="float f2"><span class="tag">Peluang menang</span><div class="wp" style="margin-top:8px"><div class="wp-track"><div class="wp-fill" style="width:56%"></div><div class="wp-mid"></div></div><div class="wp-lbl"><b style="color:var(--text)">56%</b><span>seimbang</span></div></div></div>
    </div>
  </section>

  <section class="section"><h2>Bagaimana lawan dipilihkan?</h2>
    <p class="sub">Setiap calon lawan diberi skor kecocokan 0–100 dari tiga hal. Semua angkanya transparan — kamu bisa lihat rinciannya di setiap kartu hasil.</p>
    <div class="grid g2" style="align-items:start">
      <div class="card"><div class="weights">
        <div class="wbar"><span>Skill (Elo)</span><div class="track"><div class="fill" style="width:${w.skill}%;background:var(--accent)"></div></div><b class="num">${w.skill}%</b></div>
        <div class="wbar"><span>Fair play</span><div class="track"><div class="fill" style="width:${w.fair * 2}%;background:var(--good)"></div></div><b class="num">${w.fair}%</b></div>
        <div class="wbar"><span>Jarak</span><div class="track"><div class="fill" style="width:${w.near * 1.5}%;background:var(--accent-2)"></div></div><b class="num">${w.near}%</b></div>
      </div><p class="muted small" style="margin-top:16px">Lawan wajib punya waktu luang yang beririsan denganmu dan berada dalam radius yang kamu tentukan.</p></div>
      <div class="card"><div class="formula">skill = 1 − |ΔElo| / 400
fair  = skor fair play / 100
dekat = 1 − jarak / jarak_maks
kecocokan = ${w.skill}·skill + ${w.fair}·fair + ${w.near}·dekat

peluang menang = 1 / (1 + 10^((Elo lawan − Elo kamu) / 400))</div></div>
    </div>
  </section>

  <section class="section"><h2>Cara kerja</h2><ol class="how">
    <li><h3>Atur levelmu</h3><p>Pilih Pemula, Menengah, atau Mahir. Rating Elo awalmu 1000 / 1200 / 1400.</p></li>
    <li><h3>Cari lawan</h3><p>Tentukan olahraga, tanggal, jam luang, dan radius. Hasil diurutkan berdasarkan kecocokan.</p></li>
    <li><h3>Tantang &amp; booking</h3><p>Kami mengusulkan lapangan di titik tengah kalian. Booking otomatis, biaya patungan.</p></li>
    <li><h3>Main, lapor, nilai</h3><p>Elo diperbarui setelah lawan menyetujui hasil. Beri nilai fair play agar komunitas tetap sehat.</p></li>
  </ol></section>

  <section class="section"><h2>Pilih olahraga</h2><div class="sport-tiles" style="margin-top:16px">${sports}</div></section>`);
};

// ===== Cari lapangan =====
const CS = { sport: null, date: null, venues: [] };
SC.routes['/courts'] = async () => {
  CS.sport = SC.query.sport && sportOf(SC.query.sport) ? SC.query.sport : CS.sport || 'badminton';
  CS.date = CS.date && CS.date >= SC.meta.today ? CS.date : SC.defaultDate();
  if (!SC.loc && SC.me && SC.me.lat != null) SC.loc = { lat: SC.me.lat, lng: SC.me.lng, label: SC.me.area, src: 'profile' };
  if (!SC.loc) SC.setAreaLoc('Senayan');
  SC.view(`<div class="page-head"><div><h2>Cari lapangan</h2><p>Pilih olahraga dan tanggal, lalu ketuk jam kosong untuk memesan.</p></div></div>
    <div class="card filters">
      <div id="cs-sports">${SC.sportChips(CS.sport, 'cs-sport')}</div>
      <div class="row">
        <label class="fld">Tanggal<input type="date" id="cs-date" value="${CS.date}" min="${SC.meta.today}" max="${addDays(SC.meta.today, 30)}" data-chg="cs-date"></label>
        <label class="fld">Urutkan dari dekat<select id="cs-area" data-chg="cs-area">${SC.areaOptions(SC.loc.src === 'gps' ? '' : SC.loc.label)}${SC.loc.src === 'gps' ? '<option selected>Lokasi GPS</option>' : ''}</select></label>
        <div style="flex:0 0 auto"><button class="btn" type="button" data-act="cs-gps">${SC.ico('gps')}Pakai lokasiku</button></div>
      </div>
      <div class="legend"><span><i style="background:var(--bg-2)"></i>Tersedia</span><span><i style="background:var(--card-2);opacity:.5"></i>Penuh / lewat</span></div>
    </div><div id="cs-list"></div>`);
  await csLoad();
};
async function csLoad() {
  const box = $('#cs-list');
  if (!box) return;
  box.innerHTML = '<div class="empty">Mencari lapangan…</div>';
  CS.venues = await SC.api('GET', `/api/courts/search?sport=${CS.sport}&date=${CS.date}&lat=${SC.loc.lat}&lng=${SC.loc.lng}`);
  if (!$('#cs-list')) return;
  if (!CS.venues.length) { box.innerHTML = SC.empty('Belum ada venue', 'Tidak ada venue untuk olahraga ini.'); return; }
  box.innerHTML = CS.venues.map((v) => {
    const courts = v.courts.map((c) => `<div class="court-row"><div class="court-head"><b>${esc(c.name)}</b><span class="muted small">${esc(c.surface)} · <b style="color:var(--text)">${rp(c.price)}</b>/jam</span></div>
      <div class="slots" role="group" aria-label="Jam ${esc(c.name)}">${c.hours.map((h) => `<button type="button" class="slot" data-act="cs-slot" data-court="${c.id}" data-venue="${v.id}" data-hour="${h.hour}" ${h.free ? '' : 'disabled'} aria-label="${hh(h.hour)} ${h.free ? 'tersedia' : 'tidak tersedia'}">${hh(h.hour)}</button>`).join('')}</div></div>`).join('');
    const free = v.courts.reduce((n, c) => n + c.hours.filter((h) => h.free).length, 0);
    return `<article class="card venue"><div class="venue-banner" style="background:linear-gradient(120deg,hsl(${v.hue} 55% 32%),hsl(${(v.hue + 50) % 360} 60% 22%))">${SC.courtLines()}<h3>${esc(v.name)}</h3>${v.km != null ? `<span class="km num">${v.km.toLocaleString('id-ID')} km</span>` : ''}</div>
      <div class="venue-body"><div class="amen"><span class="muted small addr">${SC.ico('pin')}${esc(v.address)}</span></div>
      <div class="amen">${v.amenities.map((a) => `<span class="pill">${esc(a)}</span>`).join('')}<span class="pill ${free ? 'good' : 'bad'}">${free} slot kosong</span></div>${courts}</div></article>`;
  }).join('');
}
SC.actions['cs-sport'] = (el) => { CS.sport = el.dataset.sport; $('#cs-sports').innerHTML = SC.sportChips(CS.sport, 'cs-sport'); return csLoad(); };
SC.onChange['cs-date'] = (el) => { if (el.value && el.value >= SC.meta.today) { CS.date = el.value; return csLoad(); } };
SC.onChange['cs-area'] = (el) => { SC.setAreaLoc(el.value); return csLoad(); };
SC.actions['cs-gps'] = async () => { await SC.useGps(); const s = $('#cs-area'); s.innerHTML += '<option selected>Lokasi GPS</option>'; s.value = 'Lokasi GPS'; SC.toast('Lokasi GPS dipakai'); return csLoad(); };
SC.actions['cs-slot'] = (el) => {
  if (!SC.requireLogin()) return;
  const v = CS.venues.find((x) => x.id === +el.dataset.venue), c = v.courts.find((x) => x.id === +el.dataset.court), start = +el.dataset.hour;
  let maxH = 0;
  for (let k = 0; k < 3; k++) { const h = c.hours.find((x) => x.hour === start + k); if (h && h.free) maxH++; else break; }
  const opts = [1, 2, 3].map((n) => `<option value="${n}"${n > maxH ? ' disabled' : ''}>${n} jam${n > maxH ? ' (tidak tersedia)' : ''}</option>`).join('');
  const body = `<div class="stack"><div class="kv"><div><span class="muted">Venue</span><b>${esc(v.name)}</b></div><div><span class="muted">Lapangan</span><b>${esc(c.name)} · ${esc(c.surface)}</b></div>
    <div><span class="muted">Tanggal</span><b>${fmtDateLong(CS.date)}</b></div></div>
    <label class="fld">Durasi<select id="bk-hours">${opts}</select></label>
    <div class="kv"><div><span class="muted">Waktu</span><b id="bk-time"></b></div><div class="tot"><span>Total</span><b id="bk-total" class="num"></b></div></div>
    <p class="muted small">Pembayaran disimulasikan (mode demo) — tidak ada transaksi nyata.</p></div>`;
  SC.modal({ title: 'Konfirmasi booking', body,
    onOpen: ({ box }) => { const upd = () => { const n = +$('#bk-hours', box).value; $('#bk-time', box).textContent = `${hh(start)} – ${hh(start + n)}`; $('#bk-total', box).textContent = rp(c.price * n); }; $('#bk-hours', box).addEventListener('change', upd); upd(); },
    actions: [{ label: 'Batal' }, { label: 'Bayar & konfirmasi (simulasi)', cls: 'primary', onClick: async ({ box, close }) => {
      await SC.api('POST', '/api/bookings', { court_id: c.id, date: CS.date, start_hour: start, hours: +$('#bk-hours', box).value });
      close(); SC.toast('Booking berhasil. Sampai jumpa di lapangan!'); csLoad();
    } }] });
};

// ===== Booking saya =====
SC.routes['/bookings'] = async () => {
  if (!SC.requireLogin()) return;
  const list = await SC.api('GET', '/api/bookings');
  const row = (b) => `<article class="card mcard"><div class="top"><div style="display:flex;gap:12px;align-items:center"><span class="lead-ico">${SC.ico(b.sport, 'lg')}</span><div><h3>${esc(b.venue)}</h3><div class="muted small">${esc(b.court)} · ${esc(b.sport_name)} · ${esc(b.area)}</div></div></div>
    <div style="text-align:right"><b>${fmtDate(b.date)} · ${hh(b.start_hour)}–${hh(b.start_hour + b.hours)}</b><div class="muted small">${rp(b.total)} · dibayar (simulasi)</div></div></div>
    <div class="acts">${b.status === 'cancelled' ? '<span class="pill bad">Dibatalkan</span>' : b.past ? '<span class="pill">Selesai</span>' : '<span class="pill good">Terkonfirmasi</span>'}
    ${b.match_id ? '<span class="pill acc">Untuk sparring</span><a class="btn sm" href="#/matches">Lihat pertandingan</a>' : (b.status === 'confirmed' && !b.past ? `<button class="btn sm danger" data-act="bk-cancel" data-id="${b.id}">Batalkan</button>` : '')}</div></article>`;
  const up = list.filter((b) => b.status === 'confirmed' && !b.past).reverse(), rest = list.filter((b) => !(b.status === 'confirmed' && !b.past));
  SC.view(`<div class="page-head"><div><h2>Booking saya</h2><p>Semua pemesanan lapangan, termasuk yang dibuat otomatis untuk sparring.</p></div><a class="btn primary" href="#/courts">+ Booking baru</a></div>
    <h3 style="margin-bottom:12px">Akan datang</h3>${up.length ? up.map(row).join('') : SC.empty('Belum ada booking', 'Pesan lapangan pertamamu sekarang.', '<a class="btn primary" href="#/courts">Cari lapangan</a>')}
    ${rest.length ? `<h3 style="margin:28px 0 12px">Riwayat</h3>${rest.map(row).join('')}` : ''}`);
};
SC.actions['bk-cancel'] = async (el) => { await SC.api('POST', `/api/bookings/${el.dataset.id}/cancel`, {}); SC.toast('Booking dibatalkan'); return SC.route(); };
