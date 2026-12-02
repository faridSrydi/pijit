// State global, konstanta protokol BLE, preset motor, dan helper bersama
(function () {
  const BP = (window.BP = window.BP || {});

  BP.$  = s => document.querySelector(s);
  BP.$$ = s => [...document.querySelectorAll(s)];

  BP.UUID = {
    svc:   '7a1c0001-5b3e-4f2a-9c1d-6e8f0a2b4c10',
    cmd:   '7a1c0002-5b3e-4f2a-9c1d-6e8f0a2b4c10',
    state: '7a1c0003-5b3e-4f2a-9c1d-6e8f0a2b4c10'
  };

  BP.MIN = 85;
  BP.MAX = 255;
  BP.DIAL_CIRCUMFERENCE = 603.19;
  BP.PRESET = [140, 190, 255];
  BP.NAMES  = ['Pelan', 'Sedang', 'Kencang'];

  BP.LED_MODES = [
    'Solid', 'Napas', 'Pelangi', 'Bergantian', 'Lari',
    'Bolak-Balik', 'Ombak Warna', 'Kelip', 'Api Hangat', 'Ikut Motor'
  ];

  BP.SWATCHES = [
    '#4FC0B3', '#FFD6A5', '#FF3B5C', '#FF8C24',
    '#FFD43B', '#2ECC71', '#3B82F6', '#A855F7'
  ];

  BP.state = {
    motor:   { duty: 0, timer: false, remain: 0, total: 0, at: 0, lastOn: 140 },
    timerUi: { min: 15, speed: 1 },
    led:     { on: false, mode: 1, r: 79, g: 192, b: 179, bright: 140, speed: 50 },
    batt:    { pct: 255, mv: 0, chg: false },
    cfg:     { buz: true, cut: false, offsetMv: 0 },
    hold:    { motor: 0, led: 0, cfg: 0 }
  };

  BP.speedName = d => (!d ? 'Mati' : BP.PRESET.includes(d) ? BP.NAMES[BP.PRESET.indexOf(d)] : 'Kustom');
  BP.toHex     = (r, g, b) => '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase();
  BP.hexToRgb  = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // Helper komponen segmented control (3 tombol)
  BP.createSeg = (el, pick) => {
    const bs = [...el.querySelectorAll('button')];
    bs.forEach((b, i) => (b.onclick = () => pick(i)));
    return i => {
      el.style.setProperty('--i', Math.max(i, 0));
      el.classList.toggle('none', i < 0);
      bs.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    };
  };

  // Toast notifikasi
  let toastTimer = null;
  BP.toast = msg => {
    const t = BP.$('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 4500);
  };
})();
