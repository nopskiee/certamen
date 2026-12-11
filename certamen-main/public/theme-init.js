// Dijalankan sinkron di <head> agar tema tidak berkedip saat halaman dimuat.
(function () {
  var t = null;
  try { t = localStorage.getItem('sc-theme'); } catch (e) {}
  if (t !== 'dark' && t !== 'light') t = window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', t);
})();
// Perangkat Apple memakai San Francisco (font sistem); perangkat lain memakai Inter yang disertakan.
try { if (/Mac|iPhone|iPad|iPod/.test(navigator.platform || '') || /Macintosh|iPhone|iPad|iPod/.test(navigator.userAgent)) document.documentElement.classList.add('apple'); } catch (e) {}
