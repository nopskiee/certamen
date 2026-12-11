'use strict';
// Matchmaker sparring: form pencarian, hasil terurut skor, radar jarak, tantangan.

const SP = { sport: null, date: null, from: 16, to: 23, duration: 1, maxKm: 15, minFair: 0, res: null, busy: false };

SC.routes['/sparring'] = async () => {
  if (!SC.requireLogin()) return;
  await SC.refreshMe();
  if (!SC.me) return;
  const mine = SC.me.ratings.map((r) => r.sport);
  if (!SP.sport || (mine.length && !mine.includes(SP.sport) && !SP.sportPicked)) SP.sport = SC.query.sport || mine[0] || 'badminton';
  if (!SP.date || SP.date < SC.meta.today) SP.date = SC.defaultDate();
  if (SP.date === SC.meta.today) SP.from = Math.max(SP.from, Math.min(SC.meta.hour + 1, 21));
  if (SP.to - SP.from < SP.duration) SP.to = Math.min(23, SP.from + 3);
  if (!SC.loc) SC.setAreaLoc(SC.me.area);
  SP.res = null;
  spRenderShell();
  await spSearch();
  // Kesan pertama: bila tanggal terpilih kosong, lompat otomatis ke tanggal terdekat yang punya lawan.
  if (SP.res && !SP.res.candidates.length && !SP.touched) {
    for (let i = 1; i <= 6; i++) {
      const d = addDays(SP.date, i);
      if (d > addDays(SC.meta.today, 14)) break;
      SP.date = d; SP.from = Math.min(SP.from, 16);
      await spSearch();
      if (SP.res && SP.res.candidates.length) { spRenderShell(); spRenderResults(); SC.toast(`Tidak ada lawan di tanggal awal — menampilkan ${fmtDate(d)}.`); return; }
    }
    SP.date = SC.defaultDate(); spRenderShell(); await spSearch();
  }
};

const hourOpts = (from, to, sel) => { let s = ''; for (let h = from; h <= to; h++) s += `<option value="${h}"${h === sel ? ' selected' : ''}>${hh(h)}</option>`; return s; };

function spRenderShell() {
  const sp = sportOf(SP.sport);
  const rating = SC.me.ratings.find((r) => r.sport === SP.sport);
  const levelBox = rating
    ? `<div class="pill acc" style="justify-self:start">${SC.ico(SP.sport)}${esc(sp.name)}: Elo <b class="num">${rating.elo}</b> · ${esc(rating.tier)} · ${rating.games} laga</div>`
    : `<div class="card flat" style="padding:14px"><b>Atur levelmu di ${esc(sp.name)}</b><p class="muted small" style="margin:4px 0 10px">Level menentukan rating Elo awalmu.</p>
        <div class="chips">${SC.meta.levels.map((l) => `<button class="chip" type="button" data-act="sp-level" data-level="${l.key}" aria-pressed="false">${l.key[0].toUpperCase() + l.key.slice(1)} (${l.start})</button>`).join('')}</div></div>`;
  const gpsOpt = SC.loc && SC.loc.src === 'gps' ? '<option selected>Lokasi GPS</option>' : '';
  SC.view(`<div class="page-head"><div><h2>Cari lawan sparring</h2><p>Algoritma menimbang skill Elo, fair play, dan jarak untuk menemukan lawan paling seimbang.</p></div></div>
  <div class="spar">
    <aside class="card"><div class="stack">
      <div id="sp-sports">${SC.sportChips(SP.sport, 'sp-sport')}</div>
      ${levelBox}
      <label class="fld">Tanggal<input type="date" id="sp-date" value="${SP.date}" min="${SC.meta.today}" max="${addDays(SC.meta.today, 14)}" data-chg="sp-field"></label>
      <div class="row"><label class="fld">Luang dari<select id="sp-from" data-chg="sp-field">${hourOpts(7, 22, SP.from)}</select></label>
        <label class="fld">Sampai<select id="sp-to" data-chg="sp-field">${hourOpts(8, 23, SP.to)}</select></label>
        <label class="fld">Durasi<select id="sp-dur" data-chg="sp-field">${[1, 2, 3].map((n) => `<option value="${n}"${n === SP.duration ? ' selected' : ''}>${n} jam</option>`).join('')}</select></label></div>
      <label class="fld">Lokasi mainmu<select id="sp-area" data-chg="sp-area">${SC.areaOptions(SC.loc && SC.loc.src !== 'gps' ? SC.loc.label : '')}${gpsOpt}</select></label>
      <button class="btn sm" type="button" data-act="sp-gps" style="justify-self:start">${SC.ico('gps')}Pakai lokasi GPS</button>
      <div><div class="range-row"><label class="fld" for="sp-km">Radius maksimum</label><output id="sp-km-o">${SP.maxKm} km</output></div>
        <input type="range" id="sp-km" min="2" max="40" step="1" value="${SP.maxKm}" data-inp="sp-km" data-chg="sp-field"></div>
      <div><div class="range-row"><label class="fld" for="sp-fair">Fair play minimum</label><output id="sp-fair-o">${SP.minFair}</output></div>
        <input type="range" id="sp-fair" min="0" max="90" step="5" value="${SP.minFair}" data-inp="sp-fair" data-chg="sp-field"></div>
      <button class="btn primary block" type="button" data-act="sp-search">Cari lawan</button>
      <button class="btn block" type="button" data-act="sp-post">Pasang permintaan sparring</button>
      <p class="muted small">“Pasang permintaan” membuat kamu muncul di pencarian pemain lain pada waktu tersebut.</p>
    </div></aside>
    <section id="sp-results" aria-live="polite"></section>
  </div>`);
}

SC.onInput['sp-km'] = (el) => { $('#sp-km-o').textContent = el.value + ' km'; };
SC.onInput['sp-fair'] = (el) => { $('#sp-fair-o').textContent = el.value; };
SC.onChange['sp-field'] = (el) => {
  SP.touched = true;
  SP.date = $('#sp-date').value; SP.from = +$('#sp-from').value; SP.to = +$('#sp-to').value; SP.duration = +$('#sp-dur').value;
  SP.maxKm = +$('#sp-km').value; SP.minFair = +$('#sp-fair').value;
  return spSearch();
};
SC.onChange['sp-area'] = (el) => { SC.setAreaLoc(el.value); return spSearch(); };
SC.actions['sp-gps'] = async () => { await SC.useGps(); spRenderShell(); SC.toast('Lokasi GPS dipakai'); return spSearch(); };
SC.actions['sp-sport'] = (el) => { SP.sport = el.dataset.sport; SP.sportPicked = true; spRenderShell(); return spSearch(); };
SC.actions['sp-level'] = async (el) => { await SC.api('POST', '/api/me/sports', { sport: SP.sport, level: el.dataset.level }); await SC.refreshMe(); spRenderShell(); SC.toast('Level tersimpan'); return spSearch(); };
SC.actions['sp-search'] = () => spSearch();

function spParams() {
  return { sport: SP.sport, date: SP.date, from: SP.from, to: SP.to, duration: SP.duration, maxKm: SP.maxKm, minFair: SP.minFair, lat: SC.loc.lat, lng: SC.loc.lng };
}
async function spSearch() {
  const box = $('#sp-results');
  if (!box) return;
  if (!SC.me.ratings.some((r) => r.sport === SP.sport)) { box.innerHTML = SC.empty('Atur levelmu dulu', 'Pilih level di panel kiri untuk mulai mencari lawan.'); return; }
  if (SP.to - SP.from < SP.duration) { box.innerHTML = SC.empty('Rentang waktu terlalu pendek', 'Jam luang harus lebih panjang dari durasi main.'); return; }
  box.innerHTML = '<div class="empty">Mencari lawan terbaik…</div>';
  try {
    SP.res = await SC.api('POST', '/api/matchmaking/search', spParams());
  } catch (e) { box.innerHTML = SC.empty('Tidak bisa mencari', esc(e.message)); return; }
  spRenderResults();
}

// Estimasi perubahan Elo untukmu (sama dengan rumus server).
const eloK = (g) => (g < 10 ? 40 : g < 30 ? 28 : 20);
function eloDelta(me, opp, games, score) { const e = 1 / (1 + Math.pow(10, (opp - me) / 400)); return Math.round(eloK(games) * (score - e)); }
const sgn = (n) => (n > 0 ? '+' + n : String(n).replace('-', '−'));

function radar(res) {
  const R = 92, c = 110, max = SP.maxKm;
  const pts = res.candidates.map((cd, i) => {
    const r = Math.max(10, Math.min(1, cd.km / max) * R), a = (cd.bearing * Math.PI) / 180;
    const x = c + r * Math.sin(a), y = c - r * Math.cos(a);
    const col = cd.score >= 75 ? 'var(--pt-hi)' : cd.score >= 55 ? 'var(--pt-mid)' : 'var(--pt-lo)';
    return `<g data-act="sp-focus" data-rid="${cd.request_id}" tabindex="0" role="button" aria-label="${esc(cd.user.name)}, ${cd.km} km, kecocokan ${Math.round(cd.score)}"><circle class="pt" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11" fill="${col}"/><text class="pt-t" x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}">${i + 1}</text></g>`;
  }).join('');
  return `<svg class="radar" viewBox="0 0 220 220" role="img" aria-label="Peta radar jarak lawan dari lokasimu"><circle class="ring" cx="${c}" cy="${c}" r="${R}"/><circle class="ring" cx="${c}" cy="${c}" r="${R * 2 / 3}"/><circle class="ring" cx="${c}" cy="${c}" r="${R / 3}"/>
    <path class="axis" d="M${c} ${c - R}V${c + R}M${c - R} ${c}H${c + R}"/><text x="${c}" y="9" text-anchor="middle">U</text>
    <text x="${c + R / 3 + 2}" y="${c - 3}">${Math.round(max / 3)}</text><text x="${c + R * 2 / 3 + 2}" y="${c - 3}">${Math.round(max * 2 / 3)}</text><text x="${c + R - 14}" y="${c + 11}">${max} km</text>
    ${pts}<circle class="me" cx="${c}" cy="${c}" r="6"/></svg>`;
}

function candCard(cd, i, res) {
  const u = cd.user, p = cd.parts;
  const win = eloDelta(res.me.elo, u.elo, res.me.games, 1), lose = eloDelta(res.me.elo, u.elo, res.me.games, 0);
  const fav = cd.win_prob >= 55 ? 'kamu unggul tipis' : cd.win_prob <= 45 ? 'lawan unggul tipis' : 'sangat seimbang';
  return `<article class="card cand" id="cand-${cd.request_id}">
    <div class="cand-main">
      <div class="cand-top">${SC.avatar(u)}<div style="min-width:0"><h3><span class="muted num" style="font-weight:600">#${i + 1}</span> <a href="#/u/${u.id}" style="color:inherit">${esc(u.name)}</a> ${SC.tier(u.tier)} ${u.is_bot ? '<span class="pill" title="Pemain simulasi untuk demo: otomatis menerima tantangan">Simulasi</span>' : ''}</h3>
        <div class="sub">Elo <b class="num" style="color:var(--text)">${u.elo}</b> (${cd.elo_diff >= 0 ? '+' : '−'}${Math.abs(cd.elo_diff)}) · ${u.wins}M–${u.losses}K · ${esc(u.area)}</div></div></div>
      <div class="metas"><span>${SC.ico('pin')}<b class="num">${cd.km.toLocaleString('id-ID')} km</b></span><span>${SC.ico('clock')}Cocok <b>${hh(cd.overlap.from)}–${hh(cd.overlap.to)}</b></span><span class="muted">(luang ${hh(cd.window.from)}–${hh(cd.window.to)})</span></div>
      <div class="fp">${SC.fairBadge(u.fair)} ${SC.tagPills(u.fair.tags)}</div>
      <div class="wp"><div class="wp-track" role="img" aria-label="Peluang menangmu ${cd.win_prob} persen"><div class="wp-fill" style="width:${cd.win_prob}%"></div><div class="wp-mid"></div></div>
        <div class="wp-lbl"><span>Peluang menangmu <b style="color:var(--text)" class="num">${cd.win_prob}%</b> · ${fav}</span><span>Menang <b class="delta up">${sgn(win)}</b> · Kalah <b class="delta down">${sgn(lose)}</b> Elo</span></div></div>
    </div>
    <div class="cand-side">
      <div class="ring" style="--p:${cd.score}" role="img" aria-label="Skor kecocokan ${Math.round(cd.score)} dari 100"><span class="num">${Math.round(cd.score)}<small>KECOCOKAN</small></span></div>
      <div style="display:grid;gap:10px;width:100%">
        <div class="parts"><div class="part part-skill"><span>Skill</span><span class="t"><i style="width:${p.skill}%"></i></span><b class="num">${p.skill}</b></div>
          <div class="part part-fair"><span>Fair play</span><span class="t"><i style="width:${p.fair}%"></i></span><b class="num">${p.fair}</b></div>
          <div class="part part-near"><span>Jarak</span><span class="t"><i style="width:${p.near}%"></i></span><b class="num">${p.near}</b></div></div>
        <button class="btn primary block" type="button" data-act="sp-challenge" data-rid="${cd.request_id}" data-name="${esc(u.name)}">Tantang</button></div>
    </div></article>`;
}

function spRenderResults() {
  const res = SP.res, box = $('#sp-results'), sp = sportOf(SP.sport);
  if (!res.candidates.length) {
    box.innerHTML = SC.empty('Belum ada lawan yang cocok', `Tidak ada lawan ${esc(sp.name)} pada ${fmtDate(res.date)} dengan filter ini. Coba perluas radius, turunkan fair play minimum, ubah jam, atau <b>pasang permintaan sparring</b> agar mereka yang menemukanmu.`,
      `<button class="btn primary" data-act="sp-post">Pasang permintaan sparring</button>`);
    return;
  }
  const w = res.weights;
  box.innerHTML = `<div class="res-head"><div><h3>${res.candidates.length} lawan cocok · ${fmtDate(res.date)}</h3><p class="muted small">Diurutkan dari skor kecocokan tertinggi. Rating kamu: <b class="num" style="color:var(--text)">${res.me.elo}</b> (${esc(res.me.tier)}).</p></div></div>
    <div class="card radar-card">${radar(res)}<div><b>Radar jarak</b><p class="muted small" style="margin:4px 0 10px">Kamu di tengah, utara di atas. Ketuk titik untuk melompat ke kartunya. Cincin = jarak dalam km.</p>
      <div class="legend"><span><i style="background:var(--pt-hi)"></i>Kecocokan ≥ 75</span><span><i style="background:var(--pt-mid)"></i>55–74</span><span><i style="background:var(--pt-lo)"></i>&lt; 55</span></div>
      <p class="muted small" style="margin-top:10px">Bobot skor: Skill ${w.skill} · Fair play ${w.fair} · Jarak ${w.near}</p></div></div>
    ${res.candidates.map((c, i) => candCard(c, i, res)).join('')}`;
}
SC.actions['sp-focus'] = (el) => { const t = $('#cand-' + el.dataset.rid); if (!t) return; t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.add('flash'); setTimeout(() => t.classList.remove('flash'), 1400); };

SC.actions['sp-post'] = async () => {
  if (SP.to - SP.from < SP.duration) throw new Error('Jam luang harus lebih panjang dari durasi main');
  await SC.api('POST', '/api/requests', spParams());
  SC.toast('Permintaan sparring dipasang. Pemain lain kini bisa menemukanmu.');
};

SC.actions['sp-challenge'] = async (el) => {
  const rid = +el.dataset.rid, name = el.dataset.name;
  const cd = SP.res.candidates.find((c) => c.request_id === rid);
  el.disabled = true;
  let sug;
  try { sug = await SC.api('POST', '/api/matchmaking/suggest', { request_id: rid, hours: SP.duration, from: SP.from, to: SP.to, lat: SC.loc.lat, lng: SC.loc.lng }); }
  finally { el.disabled = false; }
  if (!sug.options.length) { SC.toast('Tidak ada lapangan kosong di irisan waktu kalian. Coba ubah jam.', true); return; }
  const opts = sug.options.map((o, i) => `<label class="opt"><input type="radio" name="sug" value="${i}" ${i === 0 ? 'checked' : ''}>
    <div><b>${esc(o.venue.name)}</b><span class="muted small">${esc(o.court)} · ${esc(o.surface)} · ${hh(o.hour)}–${hh(o.hour + o.hours)}</span><br><span class="muted small">${SC.ico('pin')}${o.km_me} km darimu · ${o.km_opp} km dari lawan</span></div>
    <div style="text-align:right"><b class="num">${rp(Math.ceil(o.total / 2))}</b><div class="muted small">per orang</div></div></label>`).join('');
  SC.modal({ title: `Tantang ${name}`,
    body: `<p class="muted" style="margin-bottom:14px">${fmtDateLong(sug.date)} · peluang menangmu <b class="num" style="color:var(--text)">${cd.win_prob}%</b>. Pilih lapangan di dekat titik tengah kalian berdua:</p><div class="stack">${opts}</div>
      <p class="muted small" style="margin-top:14px">Biaya patungan 50:50 (simulasi). Slot langsung ditahan untukmu${cd.user.is_bot ? '. Lawan simulasi akan otomatis menerima' : ' dan menunggu lawan menerima tantangan'}.</p>`,
    actions: [{ label: 'Batal' }, { label: 'Kirim tantangan', cls: 'primary', onClick: async ({ box, close }) => {
      const o = sug.options[+$('input[name=sug]:checked', box).value];
      await SC.api('POST', '/api/matches', { request_id: rid, court_id: o.court_id, start_hour: o.hour, hours: o.hours });
      close(); SC.toast(cd.user.is_bot ? 'Tantangan diterima. Pertandingan terjadwal.' : 'Tantangan terkirim. Menunggu jawaban lawan.');
      location.hash = '#/matches';
    } }] });
};
