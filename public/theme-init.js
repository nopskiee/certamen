// Dijalankan sinkron di <head> agar tema tidak berkedip saat halaman dimuat.
(function () {
  var t = null;
  try { t = localStorage.getItem('sc-theme'); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
