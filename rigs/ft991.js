// rigs/ft991.js - Profil radiostacji Yaesu FT-991
// Samodzielny plik modelu: wszystkie różnice (komendy, parsery, tryby, pasma, S-metr, preamp) edytuj tutaj.

RIG_FILE_VERSIONS.FT991 = "0.0.14";

RIG_PROFILES.FT991 = {
  name: "Yaesu FT-991",
  modelId: "0570",
  defaultBaud: 38400,
  usbVendorId: 0x10C4,
  delimiter: ";",
  minFreq: 30000,
  maxFreq: 470000000,
  minPower: 5,
  maxPower: 100,
  supportsVfoSelect: false,
  // Kalibracja S-metru: wartość CAT 0-255 -> stopnie S / dB ponad S9 (14,2 MHz, AMP1; IPO ok. -10 dB, AMP2 ok. +10 dB).
  // UWAGA: skala NIEZWERYFIKOWANA - skopiowana z FTDX10, do ręcznej korekty.
  smeterTable: [
    { raw: 0,   s: 0, db: 0 },
    { raw: 14,  s: 1, db: 0 },
    { raw: 29,  s: 2, db: 0 },
    { raw: 43,  s: 3, db: 0 },
    { raw: 58,  s: 4, db: 0 },
    { raw: 72,  s: 5, db: 0 },
    { raw: 87,  s: 6, db: 0 },
    { raw: 101, s: 7, db: 0 },
    { raw: 116, s: 8, db: 0 },
    { raw: 130, s: 9, db: 0 },
    { raw: 151, s: 9, db: 10 },
    { raw: 172, s: 9, db: 20 },
    { raw: 193, s: 9, db: 30 },
    { raw: 213, s: 9, db: 40 },
    { raw: 234, s: 9, db: 50 },
    { raw: 255, s: 9, db: 60 }
  ],
  preampLevels: [
    { value: "0", label: "IPO" },
    { value: "1", label: "AMP1" },
    { value: "2", label: "AMP2" }
  ],

  attLevels: [
    { value: "0", label: "OFF" },
    { value: "1", label: "ATT" }
  ],
  // Po otwarciu portu: DTR=0 (RTS zostaje bez zmian - przy włączonym "CAT RTS" radio może go wymagać).
  serialSignals: { dataTerminalReady: false },
  // Pomiary w nadawaniu (komenda RM): kanały ALC=4, PO=5, SWR=6.
  meters: { po: "5", swr: "6", alc: "4", comp: "3" },
  // Opcjonalna kalibracja mierników: punkty { raw, value } (raw = wartość CAT 0-255), interpolacja liniowa.
  // Puste tablice = pokazuj wartość surową (np. 128/255). Wypełnij własnymi pomiarami (np. watomierz):
  // ustaw moc 10/50/100 W, nadaj i zapisz odczyt surowy PO oraz moc z watomierza.
  //   po:  { unit: "W", points: [ { raw: 0, value: 0 }, { raw: 128, value: 40 }, { raw: 255, value: 100 } ] }
  meterCal: {
    po:  { unit: "W", points: [] },
    swr: { unit: "",  points: [] },
    alc: { unit: "",  points: [] },
    comp: { unit: "dB", points: [] }
  },
  commands: {
    init: ["ID;", "AI1;", "FA;", "FB;", "MD0;", "PC;", "FT;", "PA0;", "RA0;", "AC;"],
    getFreqA: "FA;",
    setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
    getFreqB: "FB;",
    setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
    swapVfo: "SV;",
    copyAtoB: "AB;",
    getSplit: "FT;",
    setSplit: (on) => (on ? "FT3;" : "FT2;"),
    getMode: "MD0;",
    setMode: (code) => `MD0${code};`,
    getPower: "PC;",
    setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
    getSmeter: "SM0;",
    setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
    setPreamp: (val) => `PA0${val};`,
    getPreamp: "PA0;",
    setAtt: (val) => `RA0${val};`,
    getAtt: "RA0;",
    getId: "ID;",
    getTx: "TX;",
    getMeter: (ch) => `RM${ch};`,
    getAtu: "AC;",
    setAtu: (on) => (on ? "AC001;" : "AC000;"),
    tuneAtu: "AC002;"
  },

  parsers: {
    freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
    freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
    vfoSelect: () => null,
    split: (frame) => (frame.startsWith("FT") && frame.length === 4 ? frame[2] === "1" : null),
    mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
    smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
    power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
    preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
    att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] : null),
    meter: (frame) => (frame.startsWith("RM") && frame.length === 7 ? { ch: frame[2], raw: parseInt(frame.slice(3, 6), 10) } : null),
    tx: (frame) => (frame.startsWith("TX") && frame.length === 4 ? frame[2] : null),
    id: (frame) => (frame.startsWith("ID") && frame.length === 7 ? frame.slice(2, 6) : null),
    atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[4] !== "0", tuning: frame[4] === "2" } : null)
  },

  modes: {
    "1": "LSB", "2": "USB", "3": "CW-U", "4": "FM", "5": "AM",
    "6": "RTTY-L", "7": "CW-L", "8": "DATA-L", "9": "RTTY-U",
    "A": "DATA-FM", "B": "FM-N", "C": "DATA-U", "D": "AM-N", "E": "C4FM"
  },
  quickModes: ["1", "2", "3", "4", "5", "C"],

  bands: [
    { label: "80m",  freq: 3710000, mode: "1" },
    { label: "40m",  freq: 7150000, mode: "1" },
    { label: "20m",  freq: 14200000, mode: "2" },
    { label: "10m",  freq: 28400000, mode: "2" },
    { label: "6m",   freq: 50150000, mode: "2" },
    { label: "2m",   freq: 145500000, mode: "4" },
    { label: "70cm", freq: 433500000, mode: "4" }
  ]
};
