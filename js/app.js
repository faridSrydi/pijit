// Entry point aplikasi: navigasi tab bawah, tombol Bluetooth, dan sinkronisasi render
(function () {
  const BP = window.BP;

  function switchTab(tab) {
    BP.$$('.tab-btn').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
    BP.$$('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + tab));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  BP.renderAll = function () {
    BP.renderHome();
    BP.renderLed();
    BP.renderSettings();
  };

  function boot() {
    BP.initHome();
    BP.initLed();
    BP.initSettings();

    BP.$$('.tab-btn').forEach(b => (b.onclick = () => switchTab(b.dataset.tab)));
    BP.$('#battPill').onclick = () => switchTab('settings');
    BP.$('#connect').onclick  = () => BP.ble.toggleConnection();

    BP.ble.setConnStatus('off');
    BP.renderAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
