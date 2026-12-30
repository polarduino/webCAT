// app.js - Obsługa Web Serial API, kolejki CAT, motywów, języków i interfejsu

const APP_VERSION = "0.0.15";

let port = null;
let reader = null;
let writer = null;
let readableStreamClosed = null;
let writableStreamClosed = null;
let keepReading = false;
let readBuffer = "";

let currentFreqA = 14200000;
let currentFreqB = 14200000;
let activeVfo = "A";
let currentModeCode = null;
let currentSmeter = 0;
let isSplit = false;
let isAtuOn = false;
let isAtuTuning = false;
let isTx = false;
let smeterInterval = null;
let currentLang = "pl";
let closing = false;

const LOG_MAX_LINES = 300;
let logPaused = false;
let logPending = [];

let txTimer = null;
let txStartedAt = 0;
let audioCtx = null;
let rxFrameCount = 0;
let autoConnecting = false;
let radioTx = false;
let wasTransmitting = false;
let lastTxPoll = 0;
let peakValue = 0;
let peakTime = 0;
const TX_LIMIT_DEFAULT_S = 180;
const SMETER_PEAK_HOLD_MS = 1500;

let txQueue = Promise.resolve();
const TX_PACING_MS = 50;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function t(key) {
  return (LANGUAGES[currentLang] && LANGUAGES[currentLang].strings[key]) || key;
}

// Przeliczenie surowej wartości S-metru (0-255) na "S7" / "S9+20 dB"
// (interpolacja liniowa między punktami tabeli rig.smeterTable).
function formatSmeter(raw, rig) {
  const tbl = rig && rig.smeterTable;
  if (!tbl || !tbl.length) return String(raw);

  const v = Math.max(tbl[0].raw, Math.min(tbl[tbl.length - 1].raw, raw));
  let a = tbl[0];
  let b = tbl[tbl.length - 1];
  for (let i = 0; i < tbl.length - 1; i++) {
    if (v >= tbl[i].raw && v <= tbl[i + 1].raw) {
      a = tbl[i];
      b = tbl[i + 1];
      break;
    }
  }
  const f = b.raw === a.raw ? 0 : (v - a.raw) / (b.raw - a.raw);
  const sVal = a.s + f * (b.s - a.s);
  const dbVal = a.db + f * (b.db - a.db);

  if (dbVal >= 0.5) return `S9+${Math.round(dbVal)} dB`;
  return `S${Math.min(9, Math.floor(sVal + 1e-6))}`;
}

function smeterText(raw) {
  return `${t("smeterLabel")}: ${formatSmeter(raw, getSelectedRig())} (${raw}/255)`;
}

// Podstawianie {zmiennych} w tłumaczeniach
function tf(key, vars) {
  return t(key).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m));
}

function getSelectedRig() {
  const key = document.getElementById("rigSelect").value;
  return RIG_PROFILES[key];
}

// --- ZARZĄDZANIE MOTYWEM (JASNY / CIEMNY / AUTO) ---
function initTheme() {
  const savedTheme = localStorage.getItem("cat_theme") || "auto";
  applyTheme(savedTheme);

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if ((localStorage.getItem("cat_theme") || "auto") === "auto") {
      applyTheme("auto");
    }
  });
}

function applyTheme(mode) {
  localStorage.setItem("cat_theme", mode);
  document.querySelectorAll(".theme-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.theme === mode);
  });

  let effectiveTheme = mode;
  if (mode === "auto") {
    effectiveTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  document.documentElement.setAttribute("data-theme", effectiveTheme);
}

// --- ZARZĄDZANIE JĘZYKIEM I FLAGAMI ---
function initLanguageSelector() {
  const savedLang = localStorage.getItem("cat_lang");
  if (savedLang && LANGUAGES[savedLang]) {
    currentLang = savedLang;
  } else {
    const browserLang = navigator.language.slice(0, 2).toLowerCase();
    currentLang = LANGUAGES[browserLang] ? browserLang : "pl";
  }

  const menu = document.getElementById("langMenu");
  menu.innerHTML = "";

  Object.entries(LANGUAGES).forEach(([code, langObj]) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "lang-option";
    item.innerHTML = `${langObj.flagSvg} <span>${langObj.name}</span>`;
    item.onclick = () => {
      setLanguage(code);
      menu.classList.remove("open");
    };
    menu.appendChild(item);
  });

  document.getElementById("langTrigger").addEventListener("click", (e) => {
    e.stopPropagation();
    menu.classList.toggle("open");
  });

  document.addEventListener("click", () => menu.classList.remove("open"));
  setLanguage(currentLang);
}

function setLanguage(code) {
  if (!LANGUAGES[code]) return;
  currentLang = code;
  localStorage.setItem("cat_lang", code);
  document.documentElement.lang = code;

  const langObj = LANGUAGES[code];
  const trigger = document.getElementById("langTrigger");
  trigger.innerHTML = `${langObj.flagSvg}`;
  trigger.title = langObj.name;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    el.textContent = t(key);
  });

  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const key = el.getAttribute("data-i18n-title");
    el.title = t(key);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    const key = el.getAttribute("data-i18n-placeholder");
    el.placeholder = t(key);
  });

  const rig = getSelectedRig();
  const modeStr = currentModeCode ? (rig.modes[currentModeCode] || currentModeCode) : "---";
  document.getElementById("modeBadge").textContent = `${t("modePrefix")}: ${modeStr}`;
  document.getElementById("smeterText").textContent = smeterText(currentSmeter);
  updatePttButton();
  document.querySelectorAll(".vfo-active-pill").forEach((el) => (el.textContent = t("activeTag")));
  const pauseBtn = document.getElementById("btnLogPause");
  if (pauseBtn) pauseBtn.textContent = logPaused ? t("logResume") : t("logPause");

  if (port) {
    renderFrequencyDisplay("freqDisplayA", currentFreqA, setFrequencyA);
    renderFrequencyDisplay("freqDisplayB", currentFreqB, setFrequencyB);
  }
}

// --- O PROGRAMIE ---
function initAbout() {
  const dlg = document.getElementById("aboutDialog");
  document.getElementById("btnAbout").addEventListener("click", () => {
    document.getElementById("aboutVersion").textContent = `v${APP_VERSION}`;
    document.getElementById("aboutRigs").textContent = Object.values(RIG_PROFILES)
      .map((r) => r.name.replace(/^Yaesu /, ""))
      .join(", ");
    dlg.showModal();
  });
  document.getElementById("btnAboutClose").addEventListener("click", () => dlg.close());
  // Kliknięcie w tło: celem zdarzenia jest wtedy sam <dialog>, nie jego zawartość
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) dlg.close();
  });
}

// --- INICJALIZACJA APLIKACJI I WERYFIKACJA WERSJI ---
function initApp() {
  const i18nVer = typeof I18N_VERSION !== "undefined" ? I18N_VERSION : "brak";
  const rigsVer = typeof RIGS_VERSION !== "undefined" ? RIGS_VERSION : "brak";

  const verEl = document.getElementById("appVersion");
  if (verEl) verEl.textContent = `v${APP_VERSION}`;

  const staleRigs = (typeof RIG_FILE_VERSIONS !== "undefined" ? Object.entries(RIG_FILE_VERSIONS) : [])
    .filter(([, v]) => v !== APP_VERSION)
    .map(([k, v]) => `${k}=${v}`);

  if (i18nVer !== APP_VERSION || rigsVer !== APP_VERSION || staleRigs.length) {
    const extra = staleRigs.length ? `, ${staleRigs.join(", ")}` : "";
    logMsg(`${t("logCacheWarn")}: app=${APP_VERSION}, rigs=${rigsVer}, i18n=${i18nVer}${extra} — Ctrl+Shift+R`);
  } else {
    logMsg(`${t("logReady")} (v${APP_VERSION})`);
  }

  initTheme();
  initAbout();
  updateActiveVfoUi("A");

  const select = document.getElementById("rigSelect");
  select.innerHTML = "";
  Object.entries(RIG_PROFILES).forEach(([key, profile]) => {
    const opt = document.createElement("option");
    opt.value = key;
    opt.textContent = profile.name;
    select.appendChild(opt);
  });

  const savedRig = localStorage.getItem("cat_selected_rig");
  if (savedRig && RIG_PROFILES[savedRig]) {
    select.value = savedRig;
  }

  select.addEventListener("change", () => {
    localStorage.setItem("cat_selected_rig", select.value);
    applyRigProfileToUi();
  });

  document.getElementById("baudSelect").addEventListener("change", async (e) => {
    const rigKey = document.getElementById("rigSelect").value;
    const newBaud = e.target.value;
    localStorage.setItem(`cat_baud_${rigKey}`, newBaud);

    if (port) {
      logMsg(`${t("logBaudChange")} ${newBaud} bps...`);
      await closeSerialStreams();
      await openSerialStreams(parseInt(newBaud, 10));
    }
  });

  applyRigProfileToUi();
  initLogToolbar();
  initTxLimit();
  initLanguageSelector();

  if ("serial" in navigator) {
    navigator.serial.addEventListener("disconnect", (e) => {
      if (port && e.target === port) handleUnexpectedDisconnect();
    });
    navigator.serial.addEventListener("connect", () => {
      setTimeout(tryAutoConnect, 800);
    });
    tryAutoConnect();
  }
}

async function handleUnexpectedDisconnect() {
  logMsg(t("logDisconnected"));
  try { await closeSerialStreams(true); } catch (_) {}
  port = null;
  updateAtuUi(false, false);
  toggleUiConnected(false);
}

function applyRigProfileToUi() {
  const rigKey = document.getElementById("rigSelect").value;
  const rig = getSelectedRig();

  const savedBaud = localStorage.getItem(`cat_baud_${rigKey}`);
  document.getElementById("baudSelect").value = savedBaud || rig.defaultBaud.toString();

  ["vfoBlockA", "vfoBlockB"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.cursor = rig.supportsVfoSelect ? "pointer" : "default";
  });

  const limitInput = document.getElementById("txLimitInput");
  const savedLimit = localStorage.getItem(`cat_txlimit_${rigKey}`);
  limitInput.value = savedLimit !== null ? savedLimit : TX_LIMIT_DEFAULT_S;
  renderSmeterScale(rig);

  const pwrInput = document.getElementById("powerInput");
  pwrInput.min = rig.minPower;
  pwrInput.max = rig.maxPower;

  const bandContainer = document.getElementById("bandButtons");
  bandContainer.innerHTML = "";
  rig.bands.forEach((b) => {
    const btn = document.createElement("button");
    btn.className = "cat-ctrl";
    btn.textContent = b.label;
    btn.disabled = !port;
    btn.onclick = async () => {
      if (activeVfo === "B") {
        await setFrequencyB(b.freq);
      } else {
        await setFrequencyA(b.freq);
      }
      if (b.mode) await setMode(b.mode);
    };
    bandContainer.appendChild(btn);
  });

  const preampBlock = document.getElementById("preampBlock");
  const preampContainer = document.getElementById("preampButtons");
  preampContainer.innerHTML = "";
  const preampLevels = rig.preampLevels || [];
  preampBlock.style.display = preampLevels.length && rig.commands.setPreamp ? "" : "none";
  preampLevels.forEach((lvl) => {
    const btn = document.createElement("button");
    btn.className = "cat-ctrl preamp-btn";
    btn.dataset.preamp = lvl.value;
    btn.textContent = lvl.label;
    btn.disabled = !port;
    btn.onclick = () => setPreamp(lvl.value);
    preampContainer.appendChild(btn);
  });
  const attBlock = document.getElementById("attBlock");
  const attContainer = document.getElementById("attButtons");
  attContainer.innerHTML = "";
  const attLevels = rig.attLevels || [];
  attBlock.style.display = attLevels.length && rig.commands.setAtt ? "" : "none";
  attLevels.forEach((lvl) => {
    const btn = document.createElement("button");
    btn.className = "cat-ctrl att-btn";
    btn.dataset.att = lvl.value;
    btn.textContent = lvl.label;
    btn.disabled = !port;
    btn.onclick = () => setAtt(lvl.value);
    attContainer.appendChild(btn);
  });
  document.getElementById("atuBlock").style.display = rig.commands.setAtu ? "" : "none";

  const modeContainer = document.getElementById("modeButtons");
  modeContainer.innerHTML = "";
  rig.quickModes.forEach((code) => {
    const btn = document.createElement("button");
    btn.className = "cat-ctrl mode-btn";
    btn.dataset.mode = code;
    btn.textContent = rig.modes[code] || code;
    btn.disabled = !port;
    btn.onclick = () => setMode(code);
    modeContainer.appendChild(btn);
  });
}

function updateActiveVfoUi(vfo) {
  activeVfo = vfo;
  const boxA = document.getElementById("vfoBlockA");
  const boxB = document.getElementById("vfoBlockB");
  const tagA = document.getElementById("vfoActiveTagA");
  const tagB = document.getElementById("vfoActiveTagB");

  if (boxA && boxB) {
    boxA.classList.toggle("vfo-active", vfo === "A");
    boxA.classList.toggle("vfo-inactive", vfo !== "A");
    boxB.classList.toggle("vfo-active", vfo === "B");
    boxB.classList.toggle("vfo-inactive", vfo !== "B");
  }
  if (tagA && tagB) {
    tagA.style.display = vfo === "A" ? "inline-block" : "none";
    tagB.style.display = vfo === "B" ? "inline-block" : "none";
  }
}

function updateAtuUi(on, tuning) {
  isAtuOn = on;
  isAtuTuning = tuning;
  const btnAtu = document.getElementById("btnAtu");
  const btnTune = document.getElementById("btnAtuTune");

  if (btnAtu) {
    btnAtu.classList.toggle("active", isAtuOn);
  }
  if (btnTune) {
    btnTune.disabled = !port || !isAtuOn;
    btnTune.classList.toggle("ptt-active", isAtuTuning);
  }
}

async function selectVfo(vfo) {
  if (!port || activeVfo === vfo) return;
  const rig = getSelectedRig();
  if (!rig.supportsVfoSelect || !rig.commands.setVfoSelect) return;
  await sendCat(rig.commands.setVfoSelect(vfo), false, 40);
  await sendCat(rig.commands.getVfoSelect);
}

// --- KOMUNIKACJA WEB SERIAL ---
async function connectToPort(selectedPort, baudRate) {
  const rig = getSelectedRig();
  port = selectedPort;
  try {
    await openSerialStreams(baudRate);
    toggleUiConnected(true);
    logMsg(`${t("logConnected")}: ${rig.name} (${baudRate} bps)`);
    return true;
  } catch (err) {
    logMsg(`${t("logConnErr")}: ${err.message}`, "err");
    try { await closeSerialStreams(true); } catch (_) {}
    port = null;
    toggleUiConnected(false);
    return false;
  }
}

function saveAutoConnect(p, on) {
  localStorage.setItem("cat_autoconnect", on ? "1" : "0");
  if (on && p) {
    const info = p.getInfo();
    localStorage.setItem("cat_last_port", JSON.stringify({ vid: info.usbVendorId, pid: info.usbProductId }));
  }
}

document.getElementById("btnConnect").addEventListener("click", async () => {
  if (!("serial" in navigator)) {
    alert(t("noWebSerial"));
    return;
  }
  if (port || autoConnecting) return;

  const rig = getSelectedRig();
  let selected;
  try {
    const options = rig.usbVendorId ? { filters: [{ usbVendorId: rig.usbVendorId }] } : {};
    selected = await navigator.serial.requestPort(options);
  } catch (err) {
    logMsg(`${t("logConnErr")}: ${err.message}`, "err");
    return;
  }

  const baudRate = parseInt(document.getElementById("baudSelect").value, 10);
  if (await connectToPort(selected, baudRate)) saveAutoConnect(selected, true);
});

// Automatyczne połączenie z wcześniej autoryzowanym portem (po odświeżeniu strony / ponownym wpięciu USB)
async function tryAutoConnect() {
  if (port || autoConnecting) return;
  if (!("serial" in navigator)) return;
  if (localStorage.getItem("cat_autoconnect") !== "1") return;

  autoConnecting = true;
  try {
    const rig = getSelectedRig();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem("cat_last_port") || "null"); } catch (_) {}

    let ports = await navigator.serial.getPorts();
    ports = ports.filter((p) => {
      const info = p.getInfo();
      if (saved && saved.vid !== undefined && info.usbVendorId !== saved.vid) return false;
      if (saved && saved.pid !== undefined && info.usbProductId !== saved.pid) return false;
      if (!saved && rig.usbVendorId && info.usbVendorId !== rig.usbVendorId) return false;
      return true;
    });
    if (!ports.length) return;

    const baudRate = parseInt(document.getElementById("baudSelect").value, 10);
    for (const p of ports) {
      logMsg(t("logAutoConnect"));
      rxFrameCount = 0;
      if (!(await connectToPort(p, baudRate))) continue;

      for (let i = 0; i < 15 && rxFrameCount === 0; i++) await sleep(100);
      if (rxFrameCount > 0) return;

      // Ten port nie odpowiada (np. drugi port Dual CP210x) - zamknij i spróbuj następny
      logMsg(t("logAutoNoResp"), "err");
      await closeSerialStreams(true);
      port = null;
      updateAtuUi(false, false);
      toggleUiConnected(false);
    }
  } finally {
    autoConnecting = false;
  }
}

async function openSerialStreams(baudRate) {
  const rig = getSelectedRig();
  await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: "none" });

  if (rig.serialSignals && typeof port.setSignals === "function") {
    try { await port.setSignals(rig.serialSignals); } catch (_) {}
  }

  const textEncoder = new TextEncoderStream();
  writableStreamClosed = textEncoder.readable.pipeTo(port.writable);
  writer = textEncoder.writable.getWriter();

  txQueue = Promise.resolve();
  readBuffer = "";
  keepReading = true;
  readLoop();

  for (const cmd of rig.commands.init) {
    await sendCat(cmd);
  }

  smeterInterval = setInterval(pollMeters, 300);
}

async function closeSerialStreams(skipTxOff = false) {
  if (closing) return;
  closing = true;
  try {
    clearInterval(smeterInterval);
    smeterInterval = null;

    // Bezpieczeństwo: nie zostawiaj radia w TX
    if (isTx && !skipTxOff && writer) {
      try {
        const rig = getSelectedRig();
        await sendCat(rig.commands.setPtt(false));
      } catch (_) {}
    }
    if (isTx) resetTxState();

    keepReading = false;
    const r = reader;
    reader = null;
    if (r) {
      try { await r.cancel(); } catch (_) {}
      try { await readableStreamClosed; } catch (_) {}
    }
    readableStreamClosed = null;

    const w = writer;
    writer = null;
    if (w) {
      try { await w.close(); } catch (_) {}
      try { await writableStreamClosed; } catch (_) {}
    }
    writableStreamClosed = null;

    if (port) {
      try { await port.close(); } catch (_) {}
    }
    readBuffer = "";
    radioTx = false;
    wasTransmitting = false;
    clearMeters();
  } finally {
    closing = false;
  }
}

document.getElementById("btnDisconnect").addEventListener("click", async () => {
  saveAutoConnect(null, false);
  await closeSerialStreams();
  port = null;
  updateAtuUi(false, false);
  toggleUiConnected(false);
  logMsg(t("logDisconnected"));
});

function toggleUiConnected(connected) {
  document.getElementById("btnConnect").disabled = connected;
  document.getElementById("btnDisconnect").disabled = !connected;
  document.getElementById("rigSelect").disabled = connected;
  document.querySelectorAll(".cat-ctrl").forEach((el) => (el.disabled = !connected));
  updateAtuUi(isAtuOn, isAtuTuning);
}

function sendCat(cmd, silent = false, extraDelayMs = 0) {
  if (!writer || !cmd) return Promise.resolve();

  txQueue = txQueue.then(async () => {
    if (!writer) return;
    try {
      await writer.write(cmd);
      if (!silent) logMsg("TX -> " + cmd, "tx");
      await sleep(TX_PACING_MS + extraDelayMs);
    } catch (err) {
      logMsg(`${t("logTxErr")}: ${err.message}`, "err");
    }
  });

  return txQueue;
}

async function readLoop() {
  const rig = getSelectedRig();
  const textDecoder = new TextDecoderStream();
  readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
  const localReader = textDecoder.readable.getReader();
  reader = localReader;

  try {
    while (keepReading) {
      const { value, done } = await localReader.read();
      if (done) break;
      if (value) {
        readBuffer += value;
        const frames = readBuffer.split(rig.delimiter);
        readBuffer = frames.pop();
        for (const rawFrame of frames) {
          if (rawFrame.trim().length > 0) {
            parseCatResponse(rawFrame + rig.delimiter);
          }
        }
      }
    }
  } catch (err) {
    if (keepReading) logMsg(`${t("logReadErr")}: ${err.message}`, "err");
  } finally {
    try { localReader.releaseLock(); } catch (_) {}
  }
}

function parseCatResponse(frame) {
  const rig = getSelectedRig();
  rxFrameCount++;

  const smeter = rig.parsers.smeter(frame);
  if (smeter !== null) {
    currentSmeter = smeter;
    const pct = Math.min(100, Math.round((smeter / 255) * 100));
    document.getElementById("smeterFill").style.width = pct + "%";
    updateSmeterPeak(smeter);
    document.getElementById("smeterText").textContent = smeterText(smeter);
    const smBox = document.getElementById("logShowSm");
    if (smBox && smBox.checked) logMsg("RX <- " + frame, "sm");
    return;
  }

  const meter = rig.parsers.meter ? rig.parsers.meter(frame) : null;
  if (meter !== null) {
    handleMeter(meter, frame);
    return;
  }

  const txState = rig.parsers.tx ? rig.parsers.tx(frame) : null;
  if (txState !== null) {
    radioTx = txState !== "0";
    const smBoxTx = document.getElementById("logShowSm");
    if (smBoxTx && smBoxTx.checked) logMsg("RX <- " + frame, "sm");
    return;
  }

  logMsg("RX <- " + frame, "rx");

  if (rig.parsers.id) {
    const id = rig.parsers.id(frame);
    if (id !== null) {
      checkModelId(id);
      return;
    }
  }

  if (rig.parsers.vfoSelect) {
    const vfo = rig.parsers.vfoSelect(frame);
    if (vfo !== null) {
      updateActiveVfoUi(vfo);
      return;
    }
  }

  const freqA = rig.parsers.freqA(frame);
  if (freqA !== null) {
    currentFreqA = freqA;
    renderFrequencyDisplay("freqDisplayA", currentFreqA, setFrequencyA);
    return;
  }

  const freqB = rig.parsers.freqB(frame);
  if (freqB !== null) {
    currentFreqB = freqB;
    renderFrequencyDisplay("freqDisplayB", currentFreqB, setFrequencyB);
    return;
  }

  const split = rig.parsers.split(frame);
  if (split !== null) {
    isSplit = split;
    document.getElementById("btnSplit").classList.toggle("active", isSplit);
    return;
  }

  const modeCode = rig.parsers.mode(frame);
  if (modeCode !== null) {
    currentModeCode = modeCode;
    document.getElementById("modeBadge").textContent = `${t("modePrefix")}: ${rig.modes[modeCode] || modeCode}`;
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === modeCode);
    });
    return;
  }

  const power = rig.parsers.power(frame);
  if (power !== null) {
    document.getElementById("powerInput").value = power;
    return;
  }

  const preamp = rig.parsers.preamp(frame);
  if (preamp !== null) {
    document.querySelectorAll(".preamp-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.preamp === preamp);
    });
    return;
  }

  const att = rig.parsers.att(frame);
  if (att !== null) {
    document.querySelectorAll(".att-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.att === att);
    });
    return;
  }

  if (rig.parsers.atu) {
    const atuState = rig.parsers.atu(frame);
    if (atuState !== null) {
      updateAtuUi(atuState.on, atuState.tuning);
    }
  }
}

function renderFrequencyDisplay(elementId, hz, setterFn) {
  const str = hz.toString().padStart(9, "0");
  const container = document.getElementById(elementId);
  container.innerHTML = "";

  for (let i = 0; i < 9; i++) {
    if (i === 3 || i === 6) {
      const dot = document.createElement("span");
      dot.textContent = ".";
      container.appendChild(dot);
    }
    const span = document.createElement("span");
    span.className = "freq-digit";
    span.textContent = str[i];
    const step = Math.pow(10, 8 - i);
    span.title = `${t("stepTooltip")}: ${step.toLocaleString(currentLang)} Hz`;
    span.addEventListener("wheel", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? step : -step;
      const base = elementId === "freqDisplayB" ? currentFreqB : currentFreqA;
      setterFn(base + delta);
    });
    container.appendChild(span);
  }
}

async function setFrequencyA(hz) {
  const rig = getSelectedRig();
  if (isNaN(hz) || hz < rig.minFreq || hz > rig.maxFreq) return;
  currentFreqA = Math.round(hz);
  await sendCat(rig.commands.setFreqA(hz));
}

async function setFrequencyB(hz) {
  const rig = getSelectedRig();
  if (isNaN(hz) || hz < rig.minFreq || hz > rig.maxFreq) return;
  currentFreqB = Math.round(hz);
  await sendCat(rig.commands.setFreqB(hz));
}

function setFrequencyFromInput() {
  const val = parseInt(document.getElementById("freqInput").value, 10);
  if (activeVfo === "B") {
    setFrequencyB(val);
  } else {
    setFrequencyA(val);
  }
}

async function swapVfo() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.swapVfo, false, 60);
  if (rig.supportsVfoSelect && rig.commands.getVfoSelect) {
    await sendCat(rig.commands.getVfoSelect);
  }
  await sendCat(rig.commands.getFreqA);
  await sendCat(rig.commands.getFreqB);
}

async function copyAtoB() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.copyAtoB, false, 40);
  await sendCat(rig.commands.getFreqA);
  await sendCat(rig.commands.getFreqB);
}

async function toggleSplit() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setSplit(!isSplit), false, 30);
  await sendCat(rig.commands.getSplit);
}

async function setMode(modeCode) {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setMode(modeCode));
}

async function setPower() {
  const rig = getSelectedRig();
  let pwr = parseInt(document.getElementById("powerInput").value, 10);
  pwr = Math.max(rig.minPower, Math.min(rig.maxPower, pwr || rig.minPower));
  await sendCat(rig.commands.setPower(pwr));
}

async function setPreamp(val) {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setPreamp(val), false, 30);
  if (rig.commands.getPreamp) await sendCat(rig.commands.getPreamp);
}

async function setAtt(val) {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setAtt(val), false, 30);
  if (rig.commands.getAtt) await sendCat(rig.commands.getAtt);
}

async function toggleAtu() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setAtu(!isAtuOn), false, 40);
  await sendCat(rig.commands.getAtu);
}

async function tuneAtu() {
  if (!isAtuOn) return;
  const rig = getSelectedRig();
  await sendCat(rig.commands.tuneAtu, false, 60);
  await sendCat(rig.commands.getAtu);
}

// --- KONTROLA MODELU (komenda ID) ---
function checkModelId(id) {
  const rig = getSelectedRig();
  if (!rig.modelId) return;
  if (id === rig.modelId) {
    logMsg(tf("logModelOk", { name: rig.name, id }));
    return;
  }
  const found = Object.values(RIG_PROFILES).find((p) => p.modelId === id);
  logMsg(tf("logModelMismatch", { sel: rig.name, det: found ? found.name : t("logModelUnknown"), id }), "err");
}

// --- PTT, LIMIT CZASU TX ---
function fmtTime(sec) {
  const total = Math.floor(sec);
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}

function getTxLimitSec() {
  const v = parseInt(document.getElementById("txLimitInput").value, 10);
  return isNaN(v) || v < 0 ? 0 : Math.min(v, 3600);
}

function updatePttButton() {
  const btn = document.getElementById("btnPtt");
  if (!btn) return;
  if (!isTx) {
    btn.classList.remove("ptt-active", "ptt-warn");
    btn.textContent = t("pttIdle");
    return;
  }
  const elapsed = (Date.now() - txStartedAt) / 1000;
  const limit = getTxLimitSec();
  btn.classList.add("ptt-active");
  btn.classList.toggle("ptt-warn", limit > 0 && elapsed >= limit * 0.8);
  btn.textContent = `${t("pttActive")} ${fmtTime(elapsed)}${limit > 0 ? ` / ${fmtTime(limit)}` : ""}`;
}

function stopTxTimer() {
  if (txTimer) {
    clearInterval(txTimer);
    txTimer = null;
  }
}

function txTick() {
  if (!isTx) {
    stopTxTimer();
    return;
  }
  updatePttButton();
  const limit = getTxLimitSec();
  if (limit > 0 && (Date.now() - txStartedAt) / 1000 >= limit) {
    logMsg(`${t("logTxLimit")} (${limit} s)`, "err");
    beep();
    setTx(false);
  }
}

function resetTxState() {
  isTx = false;
  stopTxTimer();
  updatePttButton();
}

async function setTx(on) {
  if (on === isTx) return;
  const rig = getSelectedRig();
  isTx = on;
  if (on) {
    txStartedAt = Date.now();
    stopTxTimer();
    txTimer = setInterval(txTick, 250);
  } else {
    stopTxTimer();
  }
  updatePttButton();
  await sendCat(rig.commands.setPtt(on));
}

function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  } catch (_) {}
}

function beep() {
  try {
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = 880;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.25);
      osc.stop(now + i * 0.25 + 0.12);
    }
  } catch (_) {}
}

function initTxLimit() {
  document.getElementById("txLimitInput").addEventListener("change", () => {
    const rigKey = document.getElementById("rigSelect").value;
    localStorage.setItem(`cat_txlimit_${rigKey}`, String(getTxLimitSec()));
    updatePttButton();
  });
}

// Zamknięcie / przeładowanie karty w trakcie nadawania: najlepsza próba wyłączenia TX
// (przeglądarka nie gwarantuje dokończenia zapisu - nie zastępuje TOT w radiu).
function emergencyTxOff() {
  if (!isTx || !writer) return;
  try {
    const rig = getSelectedRig();
    writer.write(rig.commands.setPtt(false)).catch(() => {});
  } catch (_) {}
}
window.addEventListener("pagehide", emergencyTxOff);
window.addEventListener("beforeunload", emergencyTxOff);

document.getElementById("btnPtt").addEventListener("click", async () => {
  ensureAudio();
  await setTx(!isTx);
});

// --- POMIARY TX (PO / SWR / ALC / COMP) I WYKRYWANIE NADAWANIA ---
let txPollCycle = 0;
function pollMeters() {
  if (!port || isAtuTuning) return;
  const rig = getSelectedRig();
  const transmitting = isTx || radioTx;

  if (transmitting) {
    if (rig.commands.getMeter && rig.meters) {
      ["po", "swr", "alc", "comp"].forEach((k) => {
        if (rig.meters[k]) sendCat(rig.commands.getMeter(rig.meters[k]), true);
      });
    }
    // TX; co trzeci cykl, żeby kolejka (pauza 50 ms) nadążała przy 4 komendach RM
    txPollCycle = (txPollCycle + 1) % 3;
    if (rig.commands.getTx && txPollCycle === 0) sendCat(rig.commands.getTx, true);
  } else {
    if (rig.commands.getSmeter) sendCat(rig.commands.getSmeter, true);
    const now = Date.now();
    if (rig.commands.getTx && now - lastTxPoll >= 500) {
      lastTxPoll = now;
      sendCat(rig.commands.getTx, true);
    }
  }

  if (wasTransmitting && !transmitting) clearMeters();
  wasTransmitting = transmitting;
}

function handleMeter(m, frame) {
  const smBox = document.getElementById("logShowSm");
  if (smBox && smBox.checked) logMsg("RX <- " + frame, "sm");

  const rig = getSelectedRig();
  const key = Object.keys(rig.meters || {}).find((k) => rig.meters[k] === m.ch);
  if (!key) return;
  if (!(isTx || radioTx)) return;
  renderMeter(key, m.raw, rig);
}

// Interpolacja liniowa po punktach kalibracji; null, gdy brak (min. 2 punkty)
function interpolateCal(points, raw) {
  if (!points || points.length < 2) return null;
  const pts = points.slice().sort((a, b) => a.raw - b.raw);
  if (raw <= pts[0].raw) return pts[0].value;
  if (raw >= pts[pts.length - 1].raw) return pts[pts.length - 1].value;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (raw >= a.raw && raw <= b.raw) {
      const f = b.raw === a.raw ? 0 : (raw - a.raw) / (b.raw - a.raw);
      return a.value + f * (b.value - a.value);
    }
  }
  return null;
}

function formatMeterValue(key, raw, rig) {
  const cal = rig.meterCal && rig.meterCal[key];
  const v = cal ? interpolateCal(cal.points, raw) : null;
  if (v === null) return `${raw}/255`;
  const text = v.toLocaleString(currentLang, { maximumFractionDigits: v < 10 ? 1 : 0 });
  return cal.unit ? `${text} ${cal.unit}` : text;
}

function renderMeter(key, raw, rig) {
  const row = document.querySelector(`.tx-meter-row[data-meter="${key}"]`);
  if (!row) return;
  const pct = Math.max(0, Math.min(100, Math.round((raw / 255) * 100)));
  row.querySelector(".tx-meter-fill").style.width = pct + "%";
  row.querySelector(".tx-meter-val").textContent = formatMeterValue(key, raw, rig);
  document.getElementById("txMeters").classList.remove("idle");
}

function clearMeters() {
  document.querySelectorAll(".tx-meter-row").forEach((row) => {
    row.querySelector(".tx-meter-fill").style.width = "0%";
    row.querySelector(".tx-meter-val").textContent = "--";
  });
  const box = document.getElementById("txMeters");
  if (box) box.classList.add("idle");
}

// --- S-METR: PODZIAŁKA I PEAK HOLD ---
function renderSmeterScale(rig) {
  const box = document.getElementById("smeterScale");
  if (!box) return;
  box.innerHTML = "";
  const tbl = rig.smeterTable;
  if (!tbl) return;
  tbl.forEach((p) => {
    let label = null;
    if (p.db === 0 && p.s > 0 && p.s % 2 === 1) label = String(p.s);
    else if (p.db > 0 && p.db % 20 === 0) label = "+" + p.db;
    if (!label) return;
    const sp = document.createElement("span");
    sp.textContent = label;
    sp.style.left = (p.raw / 255) * 100 + "%";
    box.appendChild(sp);
  });
}

function updateSmeterPeak(raw) {
  const now = Date.now();
  if (raw >= peakValue || now - peakTime > SMETER_PEAK_HOLD_MS) {
    peakValue = raw;
    peakTime = now;
  }
  const el = document.getElementById("smeterPeak");
  if (el) el.style.left = Math.min(99.5, (peakValue / 255) * 100) + "%";
}

// --- MONITOR CAT (LOG) ---
function pad(n, len = 2) {
  return String(n).padStart(len, "0");
}

function formatLogTime(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
}

function logMsg(text, type = "sys") {
  const entry = { text, type, ts: new Date() };
  if (logPaused) {
    logPending.push(entry);
    if (logPending.length > LOG_MAX_LINES) logPending.shift();
    return;
  }
  appendLogEntry(entry);
}

function appendLogEntry(entry) {
  const logDiv = document.getElementById("log");
  if (!logDiv) return;

  const atBottom = logDiv.scrollHeight - logDiv.scrollTop - logDiv.clientHeight < 24;

  const line = document.createElement("div");
  line.className = `log-line log-${entry.type}`;
  line.textContent = `[${formatLogTime(entry.ts)}] ${entry.text}`;
  logDiv.appendChild(line);

  while (logDiv.childElementCount > LOG_MAX_LINES) {
    logDiv.removeChild(logDiv.firstElementChild);
  }

  if (atBottom) logDiv.scrollTop = logDiv.scrollHeight;
}

function getLogText() {
  return Array.from(document.querySelectorAll("#log .log-line"))
    .map((el) => el.textContent)
    .join("\n");
}

function setLogPaused(paused) {
  logPaused = paused;
  const btn = document.getElementById("btnLogPause");
  btn.textContent = paused ? t("logResume") : t("logPause");
  btn.classList.toggle("active", paused);

  if (!paused) {
    const pending = logPending;
    logPending = [];
    pending.forEach(appendLogEntry);
    const logDiv = document.getElementById("log");
    logDiv.scrollTop = logDiv.scrollHeight;
  }
}

function initLogToolbar() {
  const logDiv = document.getElementById("log");

  document.getElementById("logShowTx").addEventListener("change", (e) => {
    logDiv.classList.toggle("hide-tx", !e.target.checked);
    logDiv.scrollTop = logDiv.scrollHeight;
  });
  document.getElementById("logShowRx").addEventListener("change", (e) => {
    logDiv.classList.toggle("hide-rx", !e.target.checked);
    logDiv.scrollTop = logDiv.scrollHeight;
  });

  document.getElementById("btnLogPause").addEventListener("click", () => setLogPaused(!logPaused));

  document.getElementById("btnLogClear").addEventListener("click", () => {
    logDiv.innerHTML = "";
    logPending = [];
  });

  document.getElementById("btnLogCopy").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getLogText());
      logMsg(t("logCopied"));
    } catch (err) {
      logMsg(`${t("logCopyErr")}: ${err.message}`, "err");
    }
  });

  document.getElementById("btnLogSave").addEventListener("click", () => {
    const d = new Date();
    const name = `cat-log-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.txt`;
    const blob = new Blob([getLogText() + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

document.addEventListener("DOMContentLoaded", initApp);
