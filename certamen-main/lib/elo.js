'use strict';
// Sistem rating Elo untuk sparring.
//   E_A = 1 / (1 + 10^((R_B - R_A) / 400))
//   R'_A = R_A + K * (S_A - E_A)
// K lebih besar untuk pemain baru (rating provisional) supaya cepat konvergen.

const START = { pemula: 1000, menengah: 1200, mahir: 1400 };

function expected(ra, rb) {
  return 1 / (1 + Math.pow(10, (rb - ra) / 400));
}
function kFactor(games) {
  if (games < 10) return 40;   // provisional
  if (games < 30) return 28;
  return 20;
}
/** scoreA: 1 jika A menang, 0 jika kalah. Mengembalikan delta (bulat) untuk kedua pemain. */
function compute(ra, gamesA, rb, gamesB, scoreA) {
  const ea = expected(ra, rb), eb = 1 - ea;
  const dA = Math.round(kFactor(gamesA) * (scoreA - ea));
  const dB = Math.round(kFactor(gamesB) * ((1 - scoreA) - eb));
  return { dA, dB, ea };
}
function tier(elo) {
  if (elo < 1050) return 'Pemula';
  if (elo < 1250) return 'Amatir';
  if (elo < 1450) return 'Semi-Pro';
  if (elo < 1650) return 'Pro';
  return 'Elite';
}

module.exports = { START, expected, kFactor, compute, tier };
