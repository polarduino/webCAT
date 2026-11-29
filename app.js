// app.js - Obsługa Web Serial API i interfejsu

let port = null;
let reader = null;
let writer = null;
let readableStreamClosed = null;
let writableStreamClosed = null;
let keepReading = false;
let readBuffer = "";

let currentFreqA = 14200000;
let currentFreqB = 14200000;
let isSplit = false;
let isAtt = false;
let isTx = false;
let smeterInterval = null;

function getSelectedRig() {
  const key = document.getElementById("rigSelect").value;
  return RIG_PROFILES[key];
}

// Inicjalizacja listy radiostacji i odczyt ustawień z localStorage
function initApp() {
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

  // Zmiana prędkości portu (także w trakcie aktywnego połączenia)
  document.getElementById("baudSelect").addEventListener("change", async (e) => {
    const rigKey = document.getElementById("rigSelect").value;
    const newBaud = e.target.value;
    localStorage.setItem(`cat_baud_${rigKey}`, newBaud);

    if (port) {
      logMsg(`Zmiana prędkości portu na ${newBaud} bps...`);
      await closeSerialStreams();
      await openSerialStreams(parseInt(newBaud, 10));
    }
  });

  applyRigProfileToUi();
}

function applyRigProfileToUi() {
  const rigKey = document.getElementById("rigSelect").value;
  const rig = getSelectedRig();

  const savedBaud = localStorage.getItem(`cat_baud_${rigKey}`);
  document.getElementById("baudSelect").value = savedBaud || rig.defaultBaud.toString();

  const pwrInput = document.getElementById("powerInput");
  pwrInput.min = rig.minPower;
  pwrInput.max = rig.maxPower;

  // Przyciski pasm
  const bandContainer = document.getElementById("bandButtons");
  bandContainer.innerHTML = "";
  rig.bands.forEach((b) => {
    const btn = document.createElement("button");
    btn.className = "cat-ctrl";
    btn.textContent = b.label;
    btn.disabled = !port;
    btn.onclick = async () => {
      await setFrequencyA(b.freq);
      if (b.mode) await setMode(b.mode);
    };
    bandContainer.appendChild(btn);
  });

  // Przyciski emisji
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

// Nawiązanie połączenia USB
document.getElementById("btnConnect").addEventListener("click", async () => {
  if (!("serial" in navigator)) {
    alert("Brak obsługi Web Serial API. Użyj przeglądarki Edge lub Chrome.");
    return;
  }

  const rig = getSelectedRig();

  try {
    const options = rig.usbVendorId ? { filters: [{ usbVendorId: rig.usbVendorId }] } : {};
    port = await navigator.serial.requestPort(options);
    const baudRate = parseInt(document.getElementById("baudSelect").value, 10);

    await openSerialStreams(baudRate);
    toggleUiConnected(true);
    logMsg(`Połączono: ${rig.name} (${baudRate} bps)`);
  } catch (err) {
    logMsg("Błąd połączenia: " + err.message);
    port = null;
  }
});

async function openSerialStreams(baudRate) {
  const rig = getSelectedRig();
  await port.open({ baudRate, dataBits: 8, stopBits: 1, parity: "none" });

  const textEncoder = new TextEncoderStream();
  writableStreamClosed = textEncoder.readable.pipeTo(port.writable);
  writer = textEncoder.writable.getWriter();

  keepReading = true;
  readLoop();

  for (const cmd of rig.commands.init) {
    await sendCat(cmd);
  }

  smeterInterval = setInterval(() => {
    if (port && !isTx && rig.commands.getSmeter) {
      sendCat(rig.commands.getSmeter, true);
    }
  }, 250);
}

async function closeSerialStreams() {
  clearInterval(smeterInterval);
  keepReading = false;
  if (reader) {
    await reader.cancel();
    await readableStreamClosed.catch(() => {});
    reader = null;
  }
  if (writer) {
    await writer.close();
    await writableStreamClosed;
    writer = null;
  }
  if (port) {
    await port.close();
  }
}

document.getElementById("btnDisconnect").addEventListener("click", async () => {
  await closeSerialStreams();
  port = null;
  toggleUiConnected(false);
  logMsg("Rozłączono port USB.");
});

function toggleUiConnected(connected) {
  document.getElementById("btnConnect").disabled = connected;
  document.getElementById("btnDisconnect").disabled = !connected;
  document.getElementById("rigSelect").disabled = connected;
  document.querySelectorAll(".cat-ctrl").forEach((el) => (el.disabled = !connected));
}

async function sendCat(cmd, silent = false) {
  if (!writer || !cmd) return;
  await writer.write(cmd);
  if (!silent) logMsg("TX -> " + cmd);
}

async function readLoop() {
  const rig = getSelectedRig();
  const textDecoder = new TextDecoderStream();
  readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
  reader = textDecoder.readable.getReader();

  try {
    while (keepReading) {
      const { value, done } = await reader.read();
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
    if (keepReading) logMsg("Błąd odczytu: " + err.message);
  } finally {
    reader.releaseLock();
  }
}

function parseCatResponse(frame) {
  const rig = getSelectedRig();

  const smeter = rig.parsers.smeter(frame);
  if (smeter !== null) {
    const pct = Math.min(100, Math.round((smeter / 255) * 100));
    document.getElementById("smeterFill").style.width = pct + "%";
    document.getElementById("smeterText").textContent = `S-Meter: ${smeter}/255`;
    return;
  }

  logMsg("RX <- " + frame);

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
    document.getElementById("modeBadge").textContent = "MODE: " + (rig.modes[modeCode] || modeCode);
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
    isAtt = att;
    document.getElementById("btnAtt").classList.toggle("active", isAtt);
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
    span.title = `Krok: ${step.toLocaleString("pl-PL")} Hz`;
    span.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? step : -step;
      setterFn(hz + delta);
    });
    container.appendChild(span);
  }
}

async function setFrequencyA(hz) {
  const rig = getSelectedRig();
  if (isNaN(hz) || hz < rig.minFreq || hz > rig.maxFreq) return;
  await sendCat(rig.commands.setFreqA(hz));
}

async function setFrequencyB(hz) {
  const rig = getSelectedRig();
  if (isNaN(hz) || hz < rig.minFreq || hz > rig.maxFreq) return;
  await sendCat(rig.commands.setFreqB(hz));
}

function setFrequencyFromInput() {
  const val = parseInt(document.getElementById("freqInput").value, 10);
  setFrequencyA(val);
}

async function swapVfo() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.swapVfo);
  await sendCat(rig.commands.getFreqA);
  await sendCat(rig.commands.getFreqB);
}

async function copyAtoB() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.copyAtoB);
  await sendCat(rig.commands.getFreqB);
}

async function toggleSplit() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setSplit(!isSplit));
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
  await sendCat(rig.commands.setPreamp(val));
  await sendCat("PA0;");
}

async function toggleAtt() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.setAtt(!isAtt));
  await sendCat("RA0;");
}

async function tuneAtu() {
  const rig = getSelectedRig();
  await sendCat(rig.commands.tuneAtu);
}

document.getElementById("btnPtt").addEventListener("click", async () => {
  const rig = getSelectedRig();
  isTx = !isTx;
  const btn = document.getElementById("btnPtt");
  if (isTx) {
    btn.classList.add("ptt-active");
    btn.textContent = "NADAWANIE (TX ON)";
    await sendCat(rig.commands.setPtt(true));
  } else {
    btn.classList.remove("ptt-active");
    btn.textContent = "PTT (TX)";
    await sendCat(rig.commands.setPtt(false));
  }
});

function logMsg(text) {
  const logDiv = document.getElementById("log");
  const line = document.createElement("div");
  line.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
  logDiv.appendChild(line);
  logDiv.scrollTop = logDiv.scrollHeight;
}

document.addEventListener("DOMContentLoaded", initApp);
