// rigs.js - Definicje obsługiwanych radiostacji CAT

const RIGS_VERSION = "0.0.7";

const RIG_PROFILES = {
  FTDX10: {
    name: "Yaesu FTDX10",
    defaultBaud: 38400,
    usbVendorId: 0x10C4,
    delimiter: ";",
    minFreq: 30000,
    maxFreq: 75000000,
    minPower: 5,
    maxPower: 100,
    supportsVfoSelect: true,

    commands: {
      init: ["AI1;", "VS;", "FA;", "FB;", "MD0;", "PC;", "ST;", "PA0;", "RA0;", "AC;"],
      getFreqA: "FA;",
      setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
      getFreqB: "FB;",
      setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
      getVfoSelect: "VS;",
      setVfoSelect: (vfo) => (vfo === "B" ? "VS1;" : "VS0;"),
      swapVfo: "SV;",
      copyAtoB: "AB;",
      getSplit: "ST;",
      setSplit: (on) => (on ? "ST1;" : "ST0;"),
      getMode: "MD0;",
      setMode: (code) => `MD0${code};`,
      getPower: "PC;",
      setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
      getSmeter: "SM0;",
      setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
      setPreamp: (val) => `PA0${val};`,
      setAtt: (on) => (on ? "RA01;" : "RA00;"),
      getAtu: "AC;",
      setAtu: (on) => (on ? "AC011;" : "AC000;"),
      tuneAtu: "AC012;"
    },

    parsers: {
      freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      vfoSelect: (frame) => (frame.startsWith("VS") && frame.length === 4 ? (frame[2] === "1" ? "B" : "A") : null),
      split: (frame) => (frame.startsWith("ST") && frame.length === 4 ? frame[2] === "1" : null),
      mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
      smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
      power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
      preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
      att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] === "1" : null),
      atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[3] === "1", tuning: frame[4] === "2" } : null)
    },

    modes: {
      "1": "LSB", "2": "USB", "3": "CW-U", "4": "FM", "5": "AM",
      "6": "RTTY-L", "7": "CW-L", "8": "DATA-L", "9": "RTTY-U",
      "A": "DATA-FM", "B": "FM-N", "C": "DATA-U", "D": "AM-N", "E": "PSK"
    },
    quickModes: ["1", "2", "3", "4", "5", "C"],

    bands: [
      { label: "160m", freq: 1850000, mode: "1" },
      { label: "80m",  freq: 3710000, mode: "1" },
      { label: "40m",  freq: 7150000, mode: "1" },
      { label: "20m",  freq: 14200000, mode: "2" },
      { label: "15m",  freq: 21250000, mode: "2" },
      { label: "10m",  freq: 28400000, mode: "2" },
      { label: "6m",   freq: 50150000, mode: "2" },
      { label: "4m",   freq: 70150000, mode: "2" }
    ]
  },

  FT710: {
    name: "Yaesu FT-710",
    defaultBaud: 38400,
    usbVendorId: 0x10C4,
    delimiter: ";",
    minFreq: 30000,
    maxFreq: 75000000,
    minPower: 5,
    maxPower: 100,
    supportsVfoSelect: true,

    commands: {
      init: ["AI1;", "VS;", "FA;", "FB;", "MD0;", "PC;", "ST;", "PA0;", "RA0;", "AC;"],
      getFreqA: "FA;",
      setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
      getFreqB: "FB;",
      setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
      getVfoSelect: "VS;",
      setVfoSelect: (vfo) => (vfo === "B" ? "VS1;" : "VS0;"),
      swapVfo: "SV;",
      copyAtoB: "AB;",
      getSplit: "ST;",
      setSplit: (on) => (on ? "ST1;" : "ST0;"),
      getMode: "MD0;",
      setMode: (code) => `MD0${code};`,
      getPower: "PC;",
      setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
      getSmeter: "SM0;",
      setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
      setPreamp: (val) => `PA0${val};`,
      setAtt: (on) => (on ? "RA01;" : "RA00;"),
      getAtu: "AC;",
      setAtu: (on) => (on ? "AC011;" : "AC000;"),
      tuneAtu: "AC012;"
    },

    parsers: {
      freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      vfoSelect: (frame) => (frame.startsWith("VS") && frame.length === 4 ? (frame[2] === "1" ? "B" : "A") : null),
      split: (frame) => (frame.startsWith("ST") && frame.length === 4 ? frame[2] === "1" : null),
      mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
      smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
      power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
      preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
      att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] === "1" : null),
      atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[3] === "1", tuning: frame[4] === "2" } : null)
    },

    modes: {
      "1": "LSB", "2": "USB", "3": "CW-U", "4": "FM", "5": "AM",
      "6": "RTTY-L", "7": "CW-L", "8": "DATA-L", "9": "RTTY-U",
      "A": "DATA-FM", "B": "FM-N", "C": "DATA-U", "D": "AM-N", "E": "PSK"
    },
    quickModes: ["1", "2", "3", "4", "5", "C"],

    bands: [
      { label: "160m", freq: 1850000, mode: "1" },
      { label: "80m",  freq: 3710000, mode: "1" },
      { label: "40m",  freq: 7150000, mode: "1" },
      { label: "20m",  freq: 14200000, mode: "2" },
      { label: "15m",  freq: 21250000, mode: "2" },
      { label: "10m",  freq: 28400000, mode: "2" },
      { label: "6m",   freq: 50150000, mode: "2" },
      { label: "4m",   freq: 70150000, mode: "2" }
    ]
  },

  FT891: {
    name: "Yaesu FT-891",
    defaultBaud: 38400,
    usbVendorId: 0x10C4,
    delimiter: ";",
    minFreq: 30000,
    maxFreq: 56000000,
    minPower: 5,
    maxPower: 100,
    supportsVfoSelect: false,

    commands: {
      init: ["AI1;", "FA;", "FB;", "MD0;", "PC;", "ST;", "PA0;", "RA0;", "AC;"],
      getFreqA: "FA;",
      setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
      getFreqB: "FB;",
      setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
      swapVfo: "SV;",
      copyAtoB: "AB;",
      getSplit: "ST;",
      setSplit: (on) => (on ? "ST1;" : "ST0;"),
      getMode: "MD0;",
      setMode: (code) => `MD0${code};`,
      getPower: "PC;",
      setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
      getSmeter: "SM0;",
      setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
      setPreamp: (val) => `PA0${val};`,
      setAtt: (on) => (on ? "RA01;" : "RA00;"),
      getAtu: "AC;",
      setAtu: (on) => (on ? "AC011;" : "AC000;"),
      tuneAtu: "AC012;"
    },

    parsers: {
      freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      vfoSelect: () => null,
      split: (frame) => (frame.startsWith("ST") && frame.length === 4 ? frame[2] === "1" : null),
      mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
      smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
      power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
      preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
      att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] === "1" : null),
      atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[3] === "1", tuning: frame[4] === "2" } : null)
    },

    modes: {
      "1": "LSB", "2": "USB", "3": "CW-U", "4": "FM", "5": "AM",
      "6": "RTTY-L", "7": "CW-L", "8": "DATA-L", "9": "RTTY-U",
      "A": "DATA-FM", "B": "FM-N", "C": "DATA-U", "D": "AM-N"
    },
    quickModes: ["1", "2", "3", "4", "5", "C"],

    bands: [
      { label: "160m", freq: 1850000, mode: "1" },
      { label: "80m",  freq: 3710000, mode: "1" },
      { label: "40m",  freq: 7150000, mode: "1" },
      { label: "20m",  freq: 14200000, mode: "2" },
      { label: "15m",  freq: 21250000, mode: "2" },
      { label: "10m",  freq: 28400000, mode: "2" },
      { label: "6m",   freq: 50150000, mode: "2" }
    ]
  },

  FT991: {
    name: "Yaesu FT-991",
    defaultBaud: 38400,
    usbVendorId: 0x10C4,
    delimiter: ";",
    minFreq: 30000,
    maxFreq: 470000000,
    minPower: 5,
    maxPower: 100,
    supportsVfoSelect: false,

    commands: {
      init: ["AI1;", "FA;", "FB;", "MD0;", "PC;", "ST;", "PA0;", "RA0;", "AC;"],
      getFreqA: "FA;",
      setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
      getFreqB: "FB;",
      setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
      swapVfo: "SV;",
      copyAtoB: "AB;",
      getSplit: "ST;",
      setSplit: (on) => (on ? "ST1;" : "ST0;"),
      getMode: "MD0;",
      setMode: (code) => `MD0${code};`,
      getPower: "PC;",
      setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
      getSmeter: "SM0;",
      setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
      setPreamp: (val) => `PA0${val};`,
      setAtt: (on) => (on ? "RA01;" : "RA00;"),
      getAtu: "AC;",
      setAtu: (on) => (on ? "AC011;" : "AC000;"),
      tuneAtu: "AC012;"
    },

    parsers: {
      freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      vfoSelect: () => null,
      split: (frame) => (frame.startsWith("ST") && frame.length === 4 ? frame[2] === "1" : null),
      mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
      smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
      power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
      preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
      att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] === "1" : null),
      atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[3] === "1", tuning: frame[4] === "2" } : null)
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
  },

  FT991A: {
    name: "Yaesu FT-991A",
    defaultBaud: 38400,
    usbVendorId: 0x10C4,
    delimiter: ";",
    minFreq: 30000,
    maxFreq: 470000000,
    minPower: 5,
    maxPower: 100,
    supportsVfoSelect: false,

    commands: {
      init: ["AI1;", "FA;", "FB;", "MD0;", "PC;", "ST;", "PA0;", "RA0;", "AC;"],
      getFreqA: "FA;",
      setFreqA: (hz) => `FA${Math.round(hz).toString().padStart(9, "0")};`,
      getFreqB: "FB;",
      setFreqB: (hz) => `FB${Math.round(hz).toString().padStart(9, "0")};`,
      swapVfo: "SV;",
      copyAtoB: "AB;",
      getSplit: "ST;",
      setSplit: (on) => (on ? "ST1;" : "ST0;"),
      getMode: "MD0;",
      setMode: (code) => `MD0${code};`,
      getPower: "PC;",
      setPower: (w) => `PC${Math.round(w).toString().padStart(3, "0")};`,
      getSmeter: "SM0;",
      setPtt: (tx) => (tx ? "TX1;" : "TX0;"),
      setPreamp: (val) => `PA0${val};`,
      setAtt: (on) => (on ? "RA01;" : "RA00;"),
      getAtu: "AC;",
      setAtu: (on) => (on ? "AC011;" : "AC000;"),
      tuneAtu: "AC012;"
    },

    parsers: {
      freqA: (frame) => (frame.startsWith("FA") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      freqB: (frame) => (frame.startsWith("FB") && frame.length === 12 ? parseInt(frame.slice(2, 11), 10) : null),
      vfoSelect: () => null,
      split: (frame) => (frame.startsWith("ST") && frame.length === 4 ? frame[2] === "1" : null),
      mode: (frame) => (frame.startsWith("MD0") && frame.length === 5 ? frame[3] : null),
      smeter: (frame) => (frame.startsWith("SM0") && frame.length === 7 ? parseInt(frame.slice(3, 6), 10) : null),
      power: (frame) => (frame.startsWith("PC") && frame.length === 6 ? parseInt(frame.slice(2, 5), 10) : null),
      preamp: (frame) => (frame.startsWith("PA0") && frame.length === 5 ? frame[3] : null),
      att: (frame) => (frame.startsWith("RA0") && frame.length === 5 ? frame[3] === "1" : null),
      atu: (frame) => (frame.startsWith("AC") && frame.length === 6 ? { on: frame[3] === "1", tuning: frame[4] === "2" } : null)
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
  }
};
