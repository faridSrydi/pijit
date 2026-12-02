// Komunikasi Web Bluetooth LE (koneksi, antrean tulis, throttle slider, parser 20 byte)
(function () {
  const BP = window.BP;
  let dev = null, cmdChar = null, chain = Promise.resolve();
  let manualDisconnect = false, retryCount = 0;

  // Throttle pengiriman slider agar tidak membanjiri BLE
  let pendDuty = 0, tmrDuty = null;
  let pendBright = null, tmrBright = null;
  let pendSpeed = null, tmrSpeed = null;
  let pendColor = null, tmrColor = null;

  function setConnStatus(status) {
    document.body.dataset.conn = status;
    const btn = BP.$('#connect');
    btn.querySelector('span').textContent = { off: 'Hubungkan', busy: 'Menyambung…', on: 'Terhubung' }[status];
    btn.disabled = status === 'busy';
    btn.title = status === 'on' ? 'Klik untuk memutuskan' : '';
    if (BP.renderSettings) BP.renderSettings();
  }

  function send(...bytes) {
    if (!cmdChar) return;
    const payload = new Uint8Array(bytes);
    const target = cmdChar;
    chain = chain
      .then(() => (target.writeValueWithoutResponse || target.writeValue).call(target, payload))
      .catch(err => console.warn('[BLE write]', err));
  }

  function sendDuty(d) {
    pendDuty = d;
    if (tmrDuty) return;
    tmrDuty = setTimeout(() => { tmrDuty = null; send(0x01, pendDuty); }, 70);
  }

  function cancelPendingDuty() {
    clearTimeout(tmrDuty);
    tmrDuty = null;
  }

  function sendLedColor(r, g, b) {
    pendColor = [r, g, b];
    if (tmrColor) return;
    tmrColor = setTimeout(() => { tmrColor = null; send(0x12, ...pendColor); }, 70);
  }

  function sendLedBright(v) {
    pendBright = v;
    if (tmrBright) return;
    tmrBright = setTimeout(() => { tmrBright = null; send(0x13, pendBright); }, 70);
  }

  function sendLedSpeed(v) {
    pendSpeed = v;
    if (tmrSpeed) return;
    tmrSpeed = setTimeout(() => { tmrSpeed = null; send(0x14, pendSpeed); }, 70);
  }

  function sendBattOffset(mv) {
    const u = (mv + 65536) & 0xFFFF;
    send(0x21, u & 0xFF, (u >> 8) & 0xFF);
  }

  /* Parser status 20 byte dari ESP32-C3:
     [0] duty, [1] mode, [2] timerAktif, [3..4] sisa, [5..6] total,
     [7] ledOn, [8] ledMode, [9] R, [10] G, [11] B, [12] bright, [13] speed,
     [14] battPct, [15..16] battMv (LE), [17] flags (bit0=chg, bit1=buz, bit2=cut),
     [18..19] vbatOffsetMv (int16 LE) */
  function parseState(dv) {
    const now = performance.now();
    const { motor, led, batt, cfg, hold } = BP.state;

    if (now > hold.motor) {
      motor.duty = dv.getUint8(0);
      if (motor.duty) motor.lastOn = motor.duty;
    }
    motor.timer  = !!dv.getUint8(2);
    motor.remain = dv.getUint16(3, true);
    motor.total  = dv.getUint16(5, true);
    motor.at     = now;

    if (dv.byteLength >= 14 && now > hold.led) {
      led.on     = !!dv.getUint8(7);
      led.mode   = Math.min(9, dv.getUint8(8));
      led.r      = dv.getUint8(9);
      led.g      = dv.getUint8(10);
      led.b      = dv.getUint8(11);
      led.bright = Math.max(5, dv.getUint8(12));
      led.speed  = Math.max(1, Math.min(100, dv.getUint8(13)));
    }

    if (dv.byteLength >= 18) {
      batt.pct = dv.getUint8(14);
      batt.mv  = dv.getUint16(15, true);
      const flags = dv.getUint8(17);
      batt.chg = !!(flags & 0x01);
      if (now > hold.cfg) {
        cfg.buz = !!(flags & 0x02);
        cfg.cut = !!(flags & 0x04);
        if (dv.byteLength >= 20) cfg.offsetMv = dv.getInt16(18, true);
      }
    }

    if (BP.renderAll) BP.renderAll();
  }

  async function linkDevice() {
    setConnStatus('busy');
    const srv = await dev.gatt.connect();
    const svc = await srv.getPrimaryService(BP.UUID.svc);
    cmdChar   = await svc.getCharacteristic(BP.UUID.cmd);
    const sc  = await svc.getCharacteristic(BP.UUID.state);
    sc.addEventListener('characteristicvaluechanged', e => parseState(e.target.value));
    await sc.startNotifications();
    parseState(await sc.readValue());
    retryCount = 0;
    setConnStatus('on');
  }

  function onDisconnected() {
    cmdChar = null;
    Object.assign(BP.state.motor, { duty: 0, timer: false, remain: 0, total: 0, at: 0 });
    Object.assign(BP.state.batt,  { pct: 255, mv: 0, chg: false });
    if (BP.renderAll) BP.renderAll();

    if (!manualDisconnect && retryCount++ < 3) {
      setConnStatus('busy');
      setTimeout(() => linkDevice().catch(onDisconnected), 1500);
    } else {
      setConnStatus('off');
      if (!manualDisconnect) BP.toast('Koneksi terputus. Tekan Hubungkan untuk mencoba lagi.');
    }
  }

  async function connect() {
    if (!navigator.bluetooth) {
      return BP.toast('Browser ini belum mendukung Web Bluetooth. Buka di Chrome atau Edge.');
    }
    manualDisconnect = false;
    try {
      dev = await navigator.bluetooth.requestDevice({
        filters: [{ services: [BP.UUID.svc] }, { namePrefix: 'Bantal' }],
        optionalServices: [BP.UUID.svc]
      });
      dev.addEventListener('gattserverdisconnected', onDisconnected);
      await linkDevice();
    } catch (e) {
      setConnStatus('off');
      if (e.name !== 'NotFoundError') BP.toast('Gagal terhubung: ' + e.message);
    }
  }

  function toggleConnection() {
    if (document.body.dataset.conn === 'on' && dev) {
      manualDisconnect = true;
      dev.gatt.disconnect();
    } else {
      connect();
    }
  }

  BP.ble = {
    setConnStatus,
    toggleConnection,
    send,
    sendDuty,
    cancelPendingDuty,
    sendLedColor,
    sendLedBright,
    sendLedSpeed,
    sendBattOffset
  };
})();
