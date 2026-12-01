// Tab LED: Kontrol 2 LED WS2812B (ON/OFF, pratinjau hidup, warna, 10 mode, kecerahan, kecepatan)
(function () {
  const BP = window.BP;
  let swBtns = [], modeBtns = [], ledDots = [];
  let pickEl, rngBright, rngSpeed;
  let pvPhase = 0, pvLast = performance.now();

  function bumpLedHold() {
    BP.state.hold.led = performance.now() + 500;
  }

  function hsvRgb(h) {
    h = ((h % 360) + 360) % 360;
    const c = 255;
    const x = Math.round(255 * (1 - Math.abs(((h / 60) % 2) - 1)));
    if (h < 60)  return [c, x, 0];
    if (h < 120) return [x, c, 0];
    if (h < 180) return [0, c, x];
    if (h < 240) return [0, x, c];
    if (h < 300) return [x, 0, c];
    return [c, 0, x];
  }

  function paintDot(el, r, g, b, scale) {
    const { on, bright } = BP.state.led;
    const k = Math.max(0, Math.min(1, scale)) * (0.28 + 0.72 * (bright / 255));
    if (!on || k <= 0.02) {
      el.style.background = 'var(--track)';
      el.style.boxShadow  = 'none';
      return;
    }
    const rr = Math.round(r * k), gg = Math.round(g * k), bb = Math.round(b * k);
    el.style.background = `rgb(${rr},${gg},${bb})`;
    el.style.boxShadow  = `0 0 ${Math.round(6 + 10 * k)}px rgba(${rr},${gg},${bb},0.75)`;
  }

  function previewLoop(now) {
    const dt = Math.min(80, now - pvLast);
    pvLast = now;

    const { on, r, g, b, mode, speed } = BP.state.led;
    const duty = BP.state.motor.duty;
    pvPhase += dt * (0.0008 + speed * 0.000095);

    for (let i = 0; i < 2; i++) {
      if (!on) { paintDot(ledDots[i], 0, 0, 0, 0); continue; }
      if (mode === 0) {
        paintDot(ledDots[i], r, g, b, 1);
      } else if (mode === 1) {
        paintDot(ledDots[i], r, g, b, 0.12 + 0.88 * (0.5 - 0.5 * Math.cos(pvPhase)));
      } else if (mode === 2) {
        const [hr, hg, hb] = hsvRgb(pvPhase * 45 + i * 180);
        paintDot(ledDots[i], hr, hg, hb, 1);
      } else if (mode === 3) {
        const s = Math.sin(pvPhase * 1.5);
        const lvl = i === 0 ? (s > 0 ? s : 0.06) : (s < 0 ? -s : 0.06);
        paintDot(ledDots[i], r, g, b, lvl);
      } else if (mode === 4) {
        const head = (pvPhase * 0.95) % 2;
        let dist = head - i;
        if (dist < 0) dist += 2;
        const lvl = dist < 1.25 ? Math.pow(1 - dist / 1.25, 2) : 0.04;
        paintDot(ledDots[i], r, g, b, lvl);
      } else if (mode === 5) {
        const head = 0.5 + 0.5 * Math.sin(pvPhase * 1.4);
        const dist = Math.abs(head - i);
        const lvl = dist < 0.95 ? 0.04 + 0.96 * Math.pow(1 - dist / 0.95, 2) : 0.04;
        paintDot(ledDots[i], r, g, b, lvl);
      } else if (mode === 6) {
        const [hr, hg, hb] = hsvRgb(pvPhase * 32);
        paintDot(ledDots[i], hr, hg, hb, 1);
      } else if (mode === 7) {
        paintDot(ledDots[i], r, g, b, (pvPhase * 1.3) % 6.283 < 3.141 ? 1 : 0);
      } else if (mode === 8) {
        const f = Math.min(1, Math.max(0.3,
          0.65 + 0.22 * Math.sin(pvPhase * 2.2 + i * 1.73) + 0.13 * Math.sin(pvPhase * 5.9 + i)));
        paintDot(ledDots[i], 255, Math.round(92 + 42 * f), 12, f);
      } else {
        if (!duty) paintDot(ledDots[i], 40, 175, 165, 0.12 + 0.28 * (0.5 - 0.5 * Math.cos(pvPhase * 0.55)));
        else if (duty < 165) paintDot(ledDots[i], 35, 220, 150, 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(pvPhase * 0.9)));
        else if (duty < 222) paintDot(ledDots[i], 255, 155, 15, 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(pvPhase * 1.6)));
        else {
          const s = Math.sin(pvPhase * 2.6);
          const lvl = i === 0 ? (s > 0 ? 0.2 + 0.8 * s : 0.2) : (s < 0 ? 0.2 - 0.8 * s : 0.2);
          paintDot(ledDots[i], 255, 30, 70, lvl);
        }
      }
    }
    requestAnimationFrame(previewLoop);
  }

  function renderLed() {
    const l   = BP.state.led;
    const hex = BP.toHex(l.r, l.g, l.b);

    BP.$('#ledPower').setAttribute('aria-pressed', l.on);
    BP.$('#ledBody').classList.toggle('dim', !l.on);
    BP.$('#colorHex').textContent = hex;
    pickEl.value = hex.toLowerCase();

    swBtns.forEach(s => s.b.setAttribute('aria-pressed', s.hex === hex));
    modeBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === l.mode));

    rngBright.value = l.bright;
    rngBright.style.setProperty('--fill', (((l.bright - 5) / (255 - 5)) * 100) + '%');
    BP.$('#ledBrightOut').textContent = Math.round((l.bright / 255) * 100) + '%';

    rngSpeed.value = l.speed;
    rngSpeed.style.setProperty('--fill', (((l.speed - 1) / (100 - 1)) * 100) + '%');
    BP.$('#ledSpeedOut').textContent = l.speed + '%';
  }

  function initLed() {
    const swWrap   = BP.$('#swatches');
    const modeWrap = BP.$('#ledModes');
    pickEl    = BP.$('#colorPick');
    rngBright = BP.$('#ledBright');
    rngSpeed  = BP.$('#ledSpeed');
    ledDots   = [BP.$('#ld0'), BP.$('#ld1')];

    swBtns = BP.SWATCHES.map(hex => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.style.background = hex;
      b.title = hex;
      b.setAttribute('aria-label', 'Warna ' + hex);
      b.onclick = () => {
        const [r, g, b2] = BP.hexToRgb(hex);
        Object.assign(BP.state.led, { r, g, b: b2, on: true });
        bumpLedHold();
        BP.ble.sendLedColor(r, g, b2);
        renderLed();
      };
      swWrap.insertBefore(b, pickEl.parentElement);
      return { hex, b };
    });

    modeBtns = BP.LED_MODES.map((label, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mode-btn';
      b.innerHTML = '<i>' + (idx + 1) + '</i><span>' + label + '</span>';
      b.onclick = () => {
        BP.state.led.mode = idx;
        BP.state.led.on   = true;
        bumpLedHold();
        BP.ble.send(0x11, idx);
        renderLed();
      };
      modeWrap.appendChild(b);
      return b;
    });

    BP.$('#ledPower').onclick = () => {
      BP.state.led.on = !BP.state.led.on;
      bumpLedHold();
      BP.ble.send(0x10, BP.state.led.on ? 1 : 0);
      renderLed();
    };

    pickEl.oninput = () => {
      const [r, g, b] = BP.hexToRgb(pickEl.value);
      Object.assign(BP.state.led, { r, g, b, on: true });
      bumpLedHold();
      BP.ble.sendLedColor(r, g, b);
      renderLed();
    };

    rngBright.oninput = () => {
      BP.state.led.bright = +rngBright.value;
      BP.state.led.on     = true;
      bumpLedHold();
      BP.ble.sendLedBright(BP.state.led.bright);
      renderLed();
    };

    rngSpeed.oninput = () => {
      BP.state.led.speed = +rngSpeed.value;
      bumpLedHold();
      BP.ble.sendLedSpeed(BP.state.led.speed);
      renderLed();
    };

    requestAnimationFrame(previewLoop);
  }

  BP.initLed   = initLed;
  BP.renderLed = renderLed;
})();
