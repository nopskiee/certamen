'use strict';
// Animasi halus dengan GSAP. Dipanggil sekali setiap halaman selesai dirender (SC.route).
// Tanpa animasi bila pengguna meminta gerak dikurangi atau GSAP gagal dimuat.
(function () {
  if (typeof gsap === 'undefined') return;
  gsap.registerPlugin(ScrollTrigger);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Scroll halus Lenis, disinkronkan dengan ticker GSAP agar ScrollTrigger akurat.
  if (typeof Lenis !== 'undefined' && !reduce.matches) {
    SC.lenis = new Lenis({ lerp: .1, smoothWheel: true });
    SC.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => SC.lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Hanya beranda (halaman pemasaran). Halaman kerja (lapangan, laga, peringkat) dibuka puluhan kali sehari:
  // konten harus langsung tampil, bukan menunggu animasi berurutan.
  const REVEAL = '#main .hero ~ .section, #main .how li';

  SC.motion = () => {
    ScrollTrigger.getAll().forEach((t) => t.kill());
    gsap.killTweensOf('#main *');
    if (reduce.matches) return;

    // Hero: judul masuk dari bawah, ilustrasi memudar masuk, angka statistik menghitung naik.
    const h1 = document.querySelector('.hero h1');
    if (h1) {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from(h1, { y: 28, opacity: 0, duration: .7, clearProps: 'all' })
        .from('.hero p.lead, .hero .cta, .hero .stats', { y: 16, opacity: 0, duration: .55, stagger: .08, clearProps: 'all' }, '-=.4')
        .from('.hero-art img.athletes', { opacity: 0, scale: .97, y: 12, duration: 1.1, ease: 'power2.out', clearProps: 'all' }, 0.15);
      document.querySelectorAll('.hero .stats b').forEach((b) => {
        const to = parseInt(b.textContent, 10); if (!to) return;
        const o = { v: 0 };
        gsap.to(o, { v: to, duration: 1.1, ease: 'power2.out', onUpdate: () => { b.textContent = Math.round(o.v); } });
      });
    }

    // Elemen lain: muncul berurutan setiap kali masuk layar, dari atas maupun bawah (yang sudah terlihat langsung berjalan).
    const items = gsap.utils.toArray(REVEAL);
    gsap.set(items, { opacity: 0, y: 18 });
    const show = (els) => gsap.to(els, { opacity: 1, y: 0, duration: .5, stagger: .06, ease: 'power3.out', overwrite: true });
    const hide = (els) => gsap.set(els, { opacity: 0, y: 18, overwrite: true }); // diulang saat discroll naik lalu turun lagi
    ScrollTrigger.batch(items, { start: 'top 92%', onEnter: show, onEnterBack: show, onLeave: hide, onLeaveBack: hide });

    // Batang bobot skor tumbuh dari kiri.
    gsap.utils.toArray('.wbar .fill').forEach((f) => gsap.from(f, { scaleX: 0, transformOrigin: 'left center', duration: .9, ease: 'power3.out', scrollTrigger: { trigger: f, start: 'top 92%', end: 'bottom top', toggleActions: 'play reset play reset' } }));
  };
})();
