'use strict';
// Pertandingan saya, peringkat, profil, dan masuk/daftar.

// ===== Pertandingan =====
const MT = { tab: 'active' };
const STATUS = {
  pending: ['Menunggu jawaban', 'warn'], scheduled: ['Terjadwal', 'good'], awaiting_confirm: ['Menunggu konfirmasi hasil', 'warn'],
  completed: ['Selesai', 'acc'], disputed: ['Hasil disengketakan', 'bad'], declined: ['Ditolak', ''], cancelled: ['Dibatalkan', ''],
};
SC.routes['/matches'] = async () => {
  if (!SC.requireLogin()) return;
  const [ms, reqs] = await Promise.all([SC.api('GET', '/api/matches'), SC.api('GET', '/api/requests')]);
  const act = ms.filter((m) => ['pending', 'scheduled', 'awaiting_confirm'].includes(m.status));
  const done = ms.filter((m) => !['pending', 'scheduled', 'awaiting_confirm'].includes(m.status));
  const needs = act.filter((m) => m.can_respond || m.can_confirm).length + ms.filter((m) => m.can_rate).length;
  const tab = (id, label, n) => `<button role="tab" type="button" data-act="mt-tab" data-tab="${id}" aria-selected="${MT.tab === id}">${label}${n ? ` <span class="pill ${id === 'active' && needs ? 'warn' : ''}">${n}</span>` : ''}</button>`;
  const list = MT.tab === 'active' ? act : MT.tab === 'done' ? done : [];
  let body;
  if (MT.tab === 'req') {
    body = reqs.length ? reqs.map((r) => `<article class="card mcard"><div class="top"><div style="display:flex;gap:12px;align-items:center"><span class="lead-ico">${SC.ico(r.sport, 'lg')}</span><div><h3>${esc(r.sport_name)} · ${fmtDate(r.date)}</h3><div class="muted small">Luang ${hh(r.from_hour)}–${hh(r.to_hour)} · ${r.duration} jam · radius ${r.max_km} km</div></div></div>
      <div class="acts"><span class="pill ${r.status === 'open' ? 'good' : 'warn'}">${r.status === 'open' ? 'Terbuka untuk ditantang' : 'Ada tantangan masuk'}</span>${r.status === 'open' ? `<button class="btn sm danger" data-act="rq-cancel" data-id="${r.id}">Tarik</button>` : ''}</div></div></article>`).join('')
      : SC.empty('Belum ada permintaan terbuka', 'Pasang permintaan di halaman Sparring supaya lawan bisa menemukanmu.', '<a class="btn primary" href="#/sparring">Ke Sparring</a>');
  } else {
    body = list.length ? list.map(matchCard).join('') : SC.empty(MT.tab === 'active' ? 'Belum ada pertandingan aktif' : 'Belum ada riwayat', 'Cari lawan seimbang dan jadwalkan laga pertamamu.', '<a class="btn primary" href="#/sparring">Cari lawan</a>');
  }
  SC.view(`<div class="page-head"><div><h2>Pertandingan saya</h2><p>Tantangan, jadwal, laporan hasil, dan penilaian fair play.</p></div><a class="btn primary" href="#/sparring">+ Cari lawan</a></div>
    <div class="tabs" role="tablist">${tab('active', 'Aktif', act.length)}${tab('done', 'Riwayat', done.length)}${tab('req', 'Permintaan saya', reqs.length)}</div>${body}`);
  SC.matches = ms;
};
function matchCard(m) {
  const me = SC.me, o = m.opponent, [st, cls] = STATUS[m.status];
  const reported = m.winner_id != null ? (m.i_won ? 'Kamu' : esc(o.name)) : '';
  let info = '';
  if (m.status === 'awaiting_confirm') info = m.waiting_confirm ? `<p class="muted small">Kamu melaporkan <b>${reported}</b> menang${m.score ? ` (${esc(m.score)})` : ''}. Menunggu persetujuan ${esc(o.name)}.</p>` : `<p class="small"><b>${esc(o.name)}</b> melaporkan <b>${reported}</b> menang${m.score ? ` (${esc(m.score)})` : ''}. Apakah hasil ini benar?</p>`;
  if (m.status === 'completed') info = `<div class="acts" style="align-items:center"><span>${m.i_won ? SC.ico('trophy') + 'Kamu menang' : 'Kamu kalah'}${m.score ? ` · ${esc(m.score)}` : ''}</span><span class="delta ${m.elo_delta >= 0 ? 'up' : 'down'}">Elo ${m.elo_before} → ${m.elo_before + m.elo_delta} (${sgn(m.elo_delta)})</span></div>`;
  if (m.status === 'disputed') info = '<p class="muted small">Hasil tidak disepakati sehingga rating tidak berubah.</p>';
  if (m.status === 'cancelled' && m.late_cancel && m.cancelled_by_me) info = '<p class="small" style="color:var(--bad)">Pembatalan mendadak (&lt; 3 jam) mengurangi skor fair play-mu.</p>';
  const acts = [];
  if (m.can_respond) acts.push(`<button class="btn primary sm" data-act="mt-accept" data-id="${m.id}">Terima tantangan</button><button class="btn sm danger" data-act="mt-decline" data-id="${m.id}">Tolak</button>`);
  if (m.can_withdraw) acts.push(`<button class="btn sm danger" data-act="mt-cancel" data-id="${m.id}" data-pending="1">Tarik tantangan</button>`);
  if (m.can_report) acts.push(`<button class="btn primary sm" data-act="mt-report" data-id="${m.id}">Laporkan hasil</button><button class="btn sm danger" data-act="mt-cancel" data-id="${m.id}">Batalkan</button>`);
  if (m.can_confirm) acts.push(`<button class="btn primary sm" data-act="mt-confirm" data-id="${m.id}" data-agree="1">Ya, hasil benar</button><button class="btn sm danger" data-act="mt-confirm" data-id="${m.id}" data-agree="0">Tidak sesuai</button>`);
  if (m.can_rate) acts.push(`<button class="btn sm" data-act="mt-rate" data-id="${m.id}">${SC.ico('star')}Nilai fair play ${esc(o.name.split(' ')[0])}</button>`);
  return `<article class="card mcard" id="m-${m.id}">
    <div class="top"><div style="display:flex;gap:12px;align-items:center"><span class="lead-ico">${SC.ico(m.sport, 'lg')}</span><div><h3>${esc(m.sport_name)} · ${fmtDate(m.date)} · ${hh(m.start_hour)}–${hh(m.start_hour + m.hours)}</h3>
      <div class="muted small">${esc(m.venue || '—')} · ${esc(m.court || '')}${m.share ? ` · ${rp(m.share)}/orang (simulasi)` : ''}</div></div></div><span class="pill ${cls}">${st}</span></div>
    <div class="vs"><div class="side">${SC.avatar(me)}<div><b>Kamu</b><div class="muted small">${m.i_challenged ? 'Penantang' : 'Ditantang'}</div></div></div><span class="vsx">VS</span>
      <div class="side">${SC.avatar(o)}<div><a href="#/u/${o.id}" style="color:inherit"><b>${esc(o.name)}</b></a> ${o.is_bot ? '<span class="pill">Simulasi</span>' : ''}<div class="muted small">Elo ${o.elo ?? '—'} · ${esc(o.tier || '')} · Fair ${o.fair.score}</div></div></div></div>
    ${info}${acts.length ? `<div class="acts">${acts.join('')}</div>` : ''}</article>`;
}
SC.actions['mt-tab'] = (el) => { MT.tab = el.dataset.tab; return SC.route(); };
SC.actions['rq-cancel'] = async (el) => { await SC.api('DELETE', `/api/requests/${el.dataset.id}`); SC.toast('Permintaan ditarik'); return SC.route(); };
SC.actions['mt-accept'] = async (el) => { await SC.api('POST', `/api/matches/${el.dataset.id}/respond`, { accept: true }); SC.toast('Tantangan diterima. Sampai jumpa di lapangan!'); return SC.route(); };
SC.actions['mt-decline'] = async (el) => { await SC.api('POST', `/api/matches/${el.dataset.id}/respond`, { accept: false }); SC.toast('Tantangan ditolak'); return SC.route(); };
SC.actions['mt-cancel'] = (el) => {
  const m = SC.matches.find((x) => x.id === +el.dataset.id);
  const warn = !el.dataset.pending ? '<p class="small" style="margin-top:10px;color:var(--warn)">Membatalkan kurang dari 3 jam sebelum main akan mengurangi skor fair play-mu.</p>' : '';
  SC.modal({ title: 'Batalkan pertandingan?', body: `<p>${esc(m.sport_name)} vs <b>${esc(m.opponent.name)}</b> pada ${fmtDate(m.date)}, ${hh(m.start_hour)}. Booking lapangan akan dilepas.</p>${warn}`,
    actions: [{ label: 'Tidak jadi' }, { label: 'Ya, batalkan', cls: 'danger', onClick: async ({ close }) => { const r = await SC.api('POST', `/api/matches/${m.id}/cancel`, {}); close(); SC.toast(r.late_penalty ? 'Dibatalkan. Skor fair play berkurang.' : 'Pertandingan dibatalkan', !!r.late_penalty); SC.route(); } }] });
};
SC.actions['mt-report'] = (el) => {
  const m = SC.matches.find((x) => x.id === +el.dataset.id), o = m.opponent;
  SC.modal({ title: 'Laporkan hasil', body: `<div class="stack"><p class="muted small">Elo diperbarui setelah ${esc(o.name)} menyetujui hasil. Mode demo: hasil bisa dilaporkan kapan saja.</p>
    <label class="opt"><input type="radio" name="win" value="${SC.me.id}" checked><div><b>Aku menang</b></div><span></span></label>
    <label class="opt"><input type="radio" name="win" value="${o.id}"><div><b>${esc(o.name)} menang</b></div><span></span></label>
    <label class="fld">Skor (opsional)<input id="rs-score" maxlength="30" placeholder="mis. 21-15, 21-18"></label></div>`,
    actions: [{ label: 'Batal' }, { label: 'Kirim hasil', cls: 'primary', onClick: async ({ box, close }) => {
      await SC.api('POST', `/api/matches/${m.id}/result`, { winner_id: +$('input[name=win]:checked', box).value, score: $('#rs-score', box).value });
      close(); SC.toast(o.is_bot ? 'Hasil disetujui otomatis. Elo diperbarui!' : 'Hasil terkirim. Menunggu persetujuan lawan.'); if (o.is_bot) MT.tab = 'done'; SC.refreshMe(); SC.route();
    } }] });
};
SC.actions['mt-confirm'] = async (el) => { const r = await SC.api('POST', `/api/matches/${el.dataset.id}/confirm`, { agree: el.dataset.agree === '1' }); SC.toast(r.status === 'completed' ? 'Hasil disetujui. Elo diperbarui!' : 'Hasil ditandai tidak sesuai. Rating tidak berubah.'); MT.tab = 'done'; SC.refreshMe(); return SC.route(); };
SC.actions['mt-rate'] = (el) => {
  const m = SC.matches.find((x) => x.id === +el.dataset.id), o = m.opponent, tg = SC.meta.tags;
  let stars = 0;
  const tagBtn = (t, neg) => `<button type="button" class="chip" data-tag="${t.key}" aria-pressed="false" ${neg ? 'style="--x:1"' : ''}>${esc(t.label)}</button>`;
  SC.modal({ title: `Nilai fair play ${o.name.split(' ')[0]}`, body: `<div class="stack"><p class="muted small">Penilaianmu membentuk reputasi fair play. Hanya satu penilaian per pertandingan.</p>
    <div class="stars" role="radiogroup" aria-label="Bintang">${[1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" aria-checked="false" aria-label="${n} bintang" data-star="${n}">${SC.ico('star')}</button>`).join('')}</div>
    <div><b class="small">Yang positif</b><div class="tagset" style="margin-top:6px">${tg.positive.map((t) => tagBtn(t)).join('')}</div></div>
    <div><b class="small">Yang kurang baik</b><div class="tagset" style="margin-top:6px">${tg.negative.map((t) => tagBtn(t, 1)).join('')}</div></div></div>`,
    onOpen: ({ box }) => {
      box.addEventListener('click', (e) => {
        const s = e.target.closest('[data-star]'), t = e.target.closest('[data-tag]');
        if (s) { stars = +s.dataset.star; $$('[data-star]', box).forEach((b) => { const on = +b.dataset.star <= stars; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(+b.dataset.star === stars)); }); }
        if (t) t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true'));
      });
    },
    actions: [{ label: 'Nanti' }, { label: 'Kirim penilaian', cls: 'primary', onClick: async ({ box, close }) => {
      if (!stars) throw new Error('Pilih jumlah bintang dulu');
      await SC.api('POST', `/api/matches/${m.id}/fairplay`, { stars, tags: $$('[data-tag][aria-pressed=true]', box).map((b) => b.dataset.tag) });
      close(); SC.toast('Terima kasih! Penilaian tersimpan.'); SC.route();
    } }] });
};

// ===== Peringkat =====
const LB = { sport: 'badminton' };
SC.routes['/leaderboard'] = async () => {
  const rows = await SC.api('GET', `/api/leaderboard?sport=${LB.sport}`);
  const sp = sportOf(LB.sport);
  SC.view(`<div class="page-head"><div><h2>Peringkat ${esc(sp.name)}</h2><p>Diurutkan berdasarkan rating Elo. Skor fair play ditampilkan agar reputasi ikut terlihat.</p></div></div>
    <div style="margin-bottom:18px">${SC.sportChips(LB.sport, 'lb-sport')}</div>
    <div class="card table-wrap" style="padding:6px 6px"><table><thead><tr><th>#</th><th>Pemain</th><th>Tier</th><th>Elo</th><th>M–K</th><th>Fair play</th><th>Area</th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.me ? 'me' : ''}"><td class="rk ${r.rank <= 3 ? 'medal-' + r.rank : ''}">${r.rank}</td><td><a href="#/u/${r.id}" style="color:inherit;display:inline-flex;gap:10px;align-items:center">${SC.avatar(r, 'sm')}${esc(r.name)}${r.me ? ' <span class="pill acc">Kamu</span>' : ''}${r.is_bot ? ' <span class="pill">Simulasi</span>' : ''}</a></td>
      <td>${SC.tier(r.tier)}</td><td class="num"><b>${r.elo}</b></td><td class="num">${r.wins}–${r.losses}</td><td><span class="${SC.fairClass(r.fair)} num" style="font-weight:800">${r.fair}</span></td><td class="muted">${esc(r.area)}</td></tr>`).join('')}
    </tbody></table></div>`);
};
SC.actions['lb-sport'] = (el) => { LB.sport = el.dataset.sport; return SC.route(); };

// ===== Profil =====
const TIERS = [[0, 1050, 'Pemula'], [1050, 1250, 'Amatir'], [1250, 1450, 'Semi-Pro'], [1450, 1650, 'Pro'], [1650, 2000, 'Elite']];
function gauge(f) {
  const C = 2 * Math.PI * 60, off = C * (1 - f.score / 100);
  const col = f.score >= 78 ? 'var(--good)' : f.score >= 62 ? 'var(--warn)' : 'var(--bad)';
  return `<div class="gauge" role="img" aria-label="Skor fair play ${f.score} dari 100, ${esc(f.label)}"><svg viewBox="0 0 140 140"><circle class="bg" cx="70" cy="70" r="60" fill="none" stroke-width="12"/><circle class="val" cx="70" cy="70" r="60" fill="none" stroke="${col}" stroke-width="12" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>
    <div class="ctr"><div><b class="num">${f.score}</b><span>FAIR PLAY</span></div></div></div>`;
}
function rateCard(r) {
  const t = TIERS.find(([a, b]) => r.elo >= a && r.elo < b) || TIERS[4];
  const pct = Math.min(100, Math.round(((r.elo - t[0]) / (t[1] - t[0])) * 100));
  const next = TIERS[TIERS.indexOf(t) + 1];
  return `<div class="card rate-card"><div style="display:flex;justify-content:space-between;align-items:center"><b class="with-ico">${SC.ico(r.sport)}${esc(r.sport_name)}</b>${SC.tier(r.tier)}</div>
    <div class="big num">${r.elo}</div><div class="muted small">${r.wins} menang · ${r.losses} kalah · ${r.games} laga</div>
    <div class="tier-prog" role="img" aria-label="Progres tier ${pct}%"><i style="width:${pct}%"></i></div>
    <div class="muted small" style="margin-top:6px">${next ? `${next[0] - r.elo} Elo lagi menuju ${next[2]}` : 'Tier tertinggi'}</div></div>`;
}
async function renderProfile(id, own) {
  const p = await SC.api('GET', `/api/users/${id}`);
  const have = p.ratings.map((r) => r.sport), missing = SC.meta.sports.filter((s) => !have.includes(s.key));
  SC.view(`<div class="prof-head">${SC.avatar(p, 'lg')}<div style="flex:1;min-width:200px"><h2>${esc(p.name)} ${p.is_bot ? '<span class="pill">Simulasi</span>' : ''}</h2><p class="muted with-ico">${SC.ico('pin')}${esc(p.area || '—')} · ${p.matches_played} laga selesai</p>
      <div style="margin-top:12px" class="fp">${SC.tagPills(p.tags)}</div></div>${gauge(p.fair)}<div style="min-width:130px"><b>${esc(p.fair.label)}</b><div class="muted small">dari ${p.fair.n} penilaian</div></div></div>
    <h3 style="margin-bottom:12px">Rating per olahraga</h3>
    <div class="grid g3">${p.ratings.length ? p.ratings.map(rateCard).join('') : '<div class="empty" style="grid-column:1/-1">Belum ada rating.</div>'}</div>
    ${own ? `<div class="grid g2" style="margin-top:28px;align-items:start">
      <div class="card"><h3>Lokasi mainmu</h3><p class="muted small" style="margin:4px 0 12px">Dipakai untuk menghitung jarak ke lapangan dan lawan.</p><div class="stack">
        <label class="fld">Area<select id="pf-area">${SC.areaOptions(SC.me.area)}</select></label>
        <div class="acts"><button class="btn primary sm" data-act="pf-area">Simpan area</button><button class="btn sm" data-act="pf-gps">${SC.ico('gps')}Pakai GPS</button></div></div></div>
      <div class="card"><h3>Tambah olahraga</h3>${missing.length ? `<p class="muted small" style="margin:4px 0 12px">Pilih level untuk mulai membangun rating.</p><div class="stack">${missing.map((s) => `<div class="row" style="align-items:center"><b class="with-ico">${SC.ico(s.key)}${esc(s.name)}</b>
        <select data-sp-add="${s.key}" aria-label="Level ${esc(s.name)}"><option value="">Pilih level…</option>${SC.meta.levels.map((l) => `<option value="${l.key}">${l.key[0].toUpperCase() + l.key.slice(1)} (${l.start})</option>`).join('')}</select></div>`).join('')}</div>` : '<p class="muted">Kamu sudah punya rating di semua olahraga.</p>'}</div></div>
      <div style="margin-top:22px"><button class="btn danger" data-act="logout">Keluar</button></div>` : ''}`);
}
SC.routes['/profile'] = async () => { if (!SC.requireLogin()) return; await renderProfile(SC.me.id, true); };
SC.routes['/u/*'] = async (path) => { const id = parseInt(path.split('/')[2], 10); if (!id) throw new Error('Profil tidak valid'); await renderProfile(id, SC.me && SC.me.id === id); };
SC.actions['pf-area'] = async () => { await SC.api('PUT', '/api/me', { area: $('#pf-area').value }); SC.loc = null; await SC.refreshMe(); SC.toast('Area diperbarui'); return SC.route(); };
SC.actions['pf-gps'] = async () => { const l = await SC.useGps(); await SC.api('PUT', '/api/me', { lat: l.lat, lng: l.lng }); await SC.refreshMe(); SC.toast('Lokasi GPS disimpan'); return SC.route(); };
document.addEventListener('change', async (e) => {
  const s = e.target.closest('[data-sp-add]');
  if (!s || !s.value) return;
  try { await SC.api('POST', '/api/me/sports', { sport: s.dataset.spAdd, level: s.value }); await SC.refreshMe(); SC.toast('Olahraga ditambahkan'); SC.route(); } catch (err) { SC.toast(err.message, true); }
});
SC.actions.logout = async () => { await SC.api('POST', '/api/auth/logout', {}); SC.me = null; SC.loc = null; SC.renderChrome(); SC.toast('Kamu sudah keluar'); location.hash = '#/'; };

// ===== Masuk / daftar =====
const AU = { mode: 'login' };
SC.routes['/login'] = async () => {
  if (SC.me) { location.hash = '#' + (SC.query.next || '/sparring'); return; }
  const reg = AU.mode === 'register';
  SC.view(`<div class="auth card"><div class="tabs" role="tablist"><button role="tab" type="button" data-act="au-mode" data-mode="login" aria-selected="${!reg}">Masuk</button><button role="tab" type="button" data-act="au-mode" data-mode="register" aria-selected="${reg}">Daftar</button></div>
    <form id="au-form" class="stack" novalidate>
      ${reg ? '<label class="fld">Nama lengkap<input name="name" autocomplete="name" required maxlength="40"></label>' : ''}
      <label class="fld">Email<input name="email" type="email" autocomplete="email" required></label>
      <label class="fld">Kata sandi${reg ? ' (min. 8 karakter)' : ''}<input name="password" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="${reg ? 8 : 1}"></label>
      ${reg ? `<label class="fld">Area tempat main<select name="area">${SC.areaOptions('Kemang')}</select></label>
        <fieldset style="border:1px solid var(--line);border-radius:12px;padding:12px"><legend class="small muted" style="font-weight:700;padding:0 6px">Level olahragamu</legend><div class="lv-grid">
        ${SC.meta.sports.map((s) => `<div><span class="with-ico">${SC.ico(s.key)}${esc(s.name)}</span><select name="lv-${s.key}" aria-label="Level ${esc(s.name)}"><option value="">Tidak main</option>${SC.meta.levels.map((l) => `<option value="${l.key}"${s.key === 'badminton' && l.key === 'menengah' ? ' selected' : ''}>${l.key[0].toUpperCase() + l.key.slice(1)}</option>`).join('')}</select></div>`).join('')}</div></fieldset>` : ''}
      <div class="err" id="au-err" role="alert"></div>
      <button class="btn primary block lg" type="submit">${reg ? 'Buat akun' : 'Masuk'}</button>
      ${reg ? '' : '<button class="btn block" type="button" data-act="au-demo">Coba akun demo</button>'}
    </form></div>`);
  $('#au-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target), err = $('#au-err'), btn = $('button[type=submit]', e.target);
    err.textContent = ''; btn.disabled = true;
    try {
      let body = { email: f.get('email'), password: f.get('password') };
      if (reg) { body = { ...body, name: f.get('name'), area: f.get('area'), levels: Object.fromEntries(SC.meta.sports.map((s) => [s.key, f.get('lv-' + s.key)]).filter(([, v]) => v)) }; }
      await SC.api('POST', reg ? '/api/auth/register' : '/api/auth/login', body);
      await SC.refreshMe(); SC.toast(`Halo, ${SC.me.name.split(' ')[0]}!`);
      location.hash = '#' + (SC.query.next || '/sparring');
    } catch (ex) { err.textContent = ex.message; btn.disabled = false; }
  });
};
SC.actions['au-mode'] = (el) => { AU.mode = el.dataset.mode; return SC.route(); };
SC.actions['au-demo'] = async () => { await SC.api('POST', '/api/auth/login', { email: 'demo@smartcourt.id', password: 'demo1234' }); await SC.refreshMe(); SC.toast('Masuk sebagai Naufal (akun demo)'); location.hash = '#' + (SC.query.next || '/sparring'); };
