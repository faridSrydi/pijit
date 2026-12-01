// Tab Home: Dial kecepatan, tombol Nyalakan/Matikan, preset & slider PWM, dan Timer
(function () {
  const BP = window.BP;
  let rafId = 0;

  let barEl, rngEl, minsEl, setPreset, setTmSpeed;

  const clampMin = v => Math.max(1, Math.min(255, Math.round(Number(v) || 1)));

  function applyDuty(d) {
    const m = BP.state.motor;
    m.duty = d;
    BP.state.hold.motor = performance.now() + 500;
    if (d) {
      m.lastOn = d;
      BP.ble.sendDuty(d);
    } else {
      BP.ble.cancelPendingDuty();
      BP.ble.send(0x02, 0);
    }
    renderHome();
  }

  function tickTimer() {
    rafId = 0;
    const m = BP.state.motor;
    if (!m.timer) return;
    const left = Math.max(0, m.remain - (performance.now() - m.at) / 1000);
    const sec  = Math.ceil(left);
    BP.$('#left').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    BP.$('#prog').style.setProperty('--p', m.total ? left / m.total : 0);
    rafId = requestAnimationFrame(tickTimer);
  }

  function renderHome() {
    const m  = BP.state.motor;
    const tm = BP.state.timerUi;
    const d  = m.duty;
    const on = d > 0;
    const v  = on ? d : m.lastOn;

    document.body.dataset.on  = on ? 1 : 0;
    document.body.dataset.run = m.timer ? 1 : 0;

    barEl.style.strokeDashoffset = BP.DIAL_CIRCUMFERENCE * (1 - d / BP.MAX);
    BP.$('#pctN').textContent    = Math.round((d / BP.MAX) * 100);
    BP.$('#lbl').textContent     = BP.speedName(d);
    BP.$('#dial').style.setProperty('--pulse', (2.8 - (1.8 * d) / BP.MAX).toFixed(2) + 's');
    BP.$('#power').textContent   = on ? 'Matikan' : 'Nyalakan';

    setPreset(BP.PRESET.indexOf(d));
    rngEl.value = v;
    rngEl.style.setProperty('--fill', (((v - BP.MIN) / (BP.MAX - BP.MIN)) * 100) + '%');
    BP.$('#pwmOut').textContent = v + ' / 255';

    if (document.activeElement !== minsEl) minsEl.value = tm.min;
    setTmSpeed(tm.speed);
    BP.$('#runNote').textContent =
      'Kecepatan ' + BP.speedName(d).toLowerCase() + '. Motor mati otomatis saat waktu habis.';

    if (m.timer && !rafId) rafId = requestAnimationFrame(tickTimer);
  }

  function initHome() {
    barEl  = BP.$('#bar');
    rngEl  = BP.$('#pwm');
    minsEl = BP.$('#mins');

    setPreset  = BP.createSeg(BP.$('#presets'), i => applyDuty(BP.PRESET[i]));
    setTmSpeed = BP.createSeg(BP.$('#tmSpeed'), i => { BP.state.timerUi.speed = i; renderHome(); });

    BP.$('#power').onclick = () => applyDuty(BP.state.motor.duty ? 0 : BP.state.motor.lastOn);
    rngEl.oninput = () => applyDuty(+rngEl.value);

    const stepDown = v => (v <= 10 ? Math.max(1, v - 1) : v - 5);
    const stepUp   = v => (v < 10 ? v + 1 : Math.min(255, v + 5));
    BP.$('#minus').onclick = () => { BP.state.timerUi.min = stepDown(BP.state.timerUi.min); minsEl.value = BP.state.timerUi.min; renderHome(); };
    BP.$('#plus').onclick  = () => { BP.state.timerUi.min = stepUp(BP.state.timerUi.min);   minsEl.value = BP.state.timerUi.min; renderHome(); };

    minsEl.oninput = () => {
      const n = parseInt(minsEl.value, 10);
      if (!Number.isNaN(n)) BP.state.timerUi.min = clampMin(n);
    };
    minsEl.onblur = minsEl.onchange = () => {
      BP.state.timerUi.min = clampMin(minsEl.value);
      minsEl.value = BP.state.timerUi.min;
    };
    minsEl.onfocus = () => minsEl.select();

    BP.$('#start').onclick = () => {
      const tm = BP.state.timerUi;
      tm.min   = clampMin(minsEl.value);
      minsEl.value = tm.min;
      const d  = BP.PRESET[tm.speed];
      const t  = tm.min * 60;
      Object.assign(BP.state.motor, { duty: d, timer: true, remain: t, total: t, at: performance.now(), lastOn: d });
      BP.state.hold.motor = performance.now() + 500;
      BP.ble.send(0x03, tm.min, d);
      renderHome();
    };

    BP.$('#cancel').onclick = () => {
      BP.state.motor.timer = false;
      BP.ble.send(0x04, 0);
      renderHome();
    };
  }

  BP.initHome   = initHome;
  BP.renderHome = renderHome;
})();
