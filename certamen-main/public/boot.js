'use strict';
(async function boot() {
  SC.setTheme(document.documentElement.getAttribute('data-theme') || 'dark');
  $('#theme-btn').addEventListener('click', () => SC.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'));
  try {
    SC.meta = await SC.api('GET', '/api/meta');
    await SC.refreshMe();
  } catch (e) {
    $('#main').innerHTML = '<div class="empty"><b>Server tidak dapat dihubungi</b>Muat ulang halaman ini beberapa saat lagi.</div>';
    return;
  }
  window.addEventListener('hashchange', SC.route);
  SC.route();
})();
