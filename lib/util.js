'use strict';
// Utilitas umum: waktu WIB, jarak geografis, error HTTP, area.

const TZ = 'Asia/Jakarta';
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
});

/** Tanggal & jam sekarang di WIB (bukan zona waktu server). */
function nowWIB(d = new Date()) {
  const p = {};
  for (const x of fmt.formatToParts(d)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, hour: parseInt(p.hour, 10) };
}
function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function isDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
}
/** Slot yang mulai pada jam ini atau sebelumnya dianggap sudah lewat. */
function slotInPast(date, hour) {
  const n = nowWIB();
  return date < n.date || (date === n.date && hour <= n.hour);
}

function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function bearing(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const y = Math.sin((lng2 - lng1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lng2 - lng1) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code || null; }
}

/** Area populer Jabodetabek dengan titik pusatnya. */
const AREAS = {
  'Senayan': [-6.2250, 106.8000], 'Kemang': [-6.2600, 106.8150], 'Tebet': [-6.2280, 106.8550],
  'Kuningan': [-6.2300, 106.8300], 'Menteng': [-6.1950, 106.8330], 'Kelapa Gading': [-6.1600, 106.9060],
  'Pantai Indah Kapuk': [-6.1100, 106.7450], 'BSD City': [-6.3000, 106.6560], 'Bintaro': [-6.2700, 106.7300],
  'Depok': [-6.3900, 106.8200], 'Cibubur': [-6.3650, 106.8950], 'Bekasi': [-6.2380, 106.9920],
  'Tangerang': [-6.1780, 106.6320],
};

// ---- validasi input ----
function int(v, min, max, name) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${name} tidak valid`, 'bad_input');
  return n;
}
function num(v, min, max, name) {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) throw new HttpError(400, `${name} tidak valid`, 'bad_input');
  return n;
}
function str(v, min, max, name) {
  if (typeof v !== 'string') throw new HttpError(400, `${name} wajib diisi`, 'bad_input');
  const s = v.trim();
  if (s.length < min || s.length > max) throw new HttpError(400, `${name} harus ${min}-${max} karakter`, 'bad_input');
  return s;
}

module.exports = { TZ, nowWIB, addDays, isDate, slotInPast, haversine, bearing, HttpError, AREAS, int, num, str };
