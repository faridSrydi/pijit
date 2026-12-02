// Tab Settings & Header Baterai: indikator baterai + petir charge, kalibrasi, buzzer, cut-off, tema
(function () {
  const BP = window.BP;
  const THEMES = ['auto', 'light', 'dark'];
  let savedTheme = 'auto';

  function bumpCfgHold() {
    BP.state.hold.cfg = performance.now() + 600;
  }

  function applyTheme(t) {
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('bp_theme', t); } catch (e) {}
  }

  function renderSettings() {
    const isConn = document.body.dataset.conn === 'on';
    const batt   = BP.state.batt;
    const cfg    = BP.state.cfg;
    const valid  = isConn && batt.pct <= 100 && batt.mv >= 2500;
    const pill   = BP.$('#battPill');

    pill.classList.toggle('na',  !valid);
    pill.classList.toggle('chg', valid && batt.chg);
    pill.classList.toggle('low', valid && !batt.chg && batt.pct <= 15);
    pill.classList.toggle('med', valid && !batt.chg && batt.pct > 15 && batt.pct <= 30);

    if (valid) {
      const vStr = (batt.mv / 1000).toFixed(2).replace('.', ',') + ' V';
      BP.$('#battPillTxt').textContent = batt.pct + '%';
      BP.$('#battPillFill').setAttribute('width', ((13.6 * batt.pct) / 100).toFixed(1));
      BP.$('#battPctBig').textContent  = batt.pct + '%';
      BP.$('#battVoltTxt').textContent = vStr + (batt.chg ? ' · Mengisi daya' : ' · Li-ion 2S');

      const bf = BP.$('#battBarFill');
      bf.style.width = batt.pct + '%';
      bf.style.background = batt.chg
        ? 'var(--chg)'
        : batt.pct <= 15 ? 'var(--danger)' : batt.pct <= 30 ? 'var(--warn)' : 'var(--accent)';

      BP.$('#chgBadge').classList.toggle('on', batt.chg);
      BP.$('#chgTxt').textContent = batt.chg ? 'Mengisi' : 'Baterai';
    } else {
      BP.$('#battPillTxt').textContent = '--%';
      BP.$('#battPillFill').setAttribute('width', '0');
      BP.$('#battPctBig').textContent  = '--%';
      BP.$('#battVoltTxt').textContent = isConn ? 'Sensor baterai tidak terdeteksi (USB)' : 'Hubungkan Bluetooth dulu';
      BP.$('#battBarFill').style.width = '0%';
      BP.$('#chgBadge').classList.remove('on');
      BP.$('#chgTxt').textContent = isConn ? 'USB / N/A' : 'Offline';
    }

    const sign = cfg.offsetMv > 0 ? '+' : '';
    BP.$('#calVal').textContent = sign + (cfg.offsetMv / 1000).toFixed(2).replace('.', ',') + ' V';
    BP.$('#setBuz').setAttribute('aria-pressed', cfg.buz);
    BP.$('#setCut').setAttribute('aria-pressed', cfg.cut);
  }

  function initSettings() {
    try { savedTheme = localStorage.getItem('bp_theme') || 'auto'; } catch (e) {}
    if (!THEMES.includes(savedTheme)) savedTheme = 'auto';
    applyTheme(savedTheme);

    const setThemeUI = BP.createSeg(BP.$('#themeSeg'), i => {
      savedTheme = THEMES[i];
      applyTheme(savedTheme);
      setThemeUI(i);
    });
    setThemeUI(THEMES.indexOf(savedTheme));

    BP.$('#setBuz').onclick = () => {
      BP.state.cfg.buz = !BP.state.cfg.buz;
      bumpCfgHold();
      BP.ble.send(0x20, BP.state.cfg.buz ? 1 : 0);
      renderSettings();
    };

    BP.$('#setCut').onclick = () => {
      BP.state.cfg.cut = !BP.state.cfg.cut;
      bumpCfgHold();
      BP.ble.send(0x22, BP.state.cfg.cut ? 1 : 0);
      renderSettings();
    };

    BP.$('#calMinus').onclick = () => {
      BP.state.cfg.offsetMv = Math.max(-500, BP.state.cfg.offsetMv - 50);
      bumpCfgHold();
      BP.ble.sendBattOffset(BP.state.cfg.offsetMv);
      renderSettings();
    };

    BP.$('#calPlus').onclick = () => {
      BP.state.cfg.offsetMv = Math.min(500, BP.state.cfg.offsetMv + 50);
      bumpCfgHold();
      BP.ble.sendBattOffset(BP.state.cfg.offsetMv);
      renderSettings();
    };
  }

  BP.initSettings   = initSettings;
  BP.renderSettings = renderSettings;
})();
