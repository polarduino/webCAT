# WebCAT Control

[Wersja polska → README.md](README.md)

A web interface for controlling Yaesu transceivers over CAT (Web Serial API). It runs in the browser with no installation and no server – static files are enough.

**Supported radios:** FTDX10, FT-710, FT-891, FT-991, FT-991A.

## Requirements

- A browser with Web Serial API: **Chrome or Edge** (Firefox and Safari do not support it).
- The page must be in a secure context: `https://`, `http://localhost`, or a file opened locally (`file://`).
- The radio's USB driver (Silicon Labs CP210x) and a USB cable to the radio.
- Only one program can open a COM port at a time. Close other programs that use CAT (logger, WSJT-X, HRD, etc.).

## Quick start

1. In the radio's menu set the CAT baud rate to the same value as in the app (default 38400 bps). The menu item name depends on the model.
2. Choose the transceiver and baud rate in the top bar, click **Connect USB (CAT)** and pick the port.
   - Radios with two ports (e.g. FTDX10 – "Dual CP210x") show two COM ports; CAT runs on the "Enhanced" port.
3. After connecting, the app reads the radio state and the controls become enabled.

Next time: if you connected earlier and did not click **Disconnect**, the app reconnects to the previous port by itself (see "Auto-connect").

## Usage

### Top bar
- **Transceiver** and **baud rate** – the choice is remembered (baud rate separately per radio). The radio selector is locked while connected.
- **Connect USB (CAT)** / **Disconnect**.
- **Theme:** light, dark, auto (follows the system).
- **Language:** Polish, English, German, Italian, French.

### VFO and frequency
- **VFO-A** and **VFO-B** show the frequencies. **Scrolling the mouse wheel over a digit** changes the frequency by that digit's step (e.g. over the 10 kHz digit – by 10 kHz). A tooltip with the step appears on hover.
- Clicking a VFO block selects the active VFO (FTDX10 and FT-710 only; the other models have no VFO-select command).
- **A ↔ B** swaps the VFOs, **A = B** copies A to B, **SPLIT** toggles split operation (FT-991 and FT-991A use the `FT` command, the other models use `ST`).
- The **Frequency in Hz** field + **Set VFO** sets the frequency of the active VFO.
- The mode badge shows the current operating mode.

### S-meter
- Text: S-units and the raw value, e.g. `S9+20 dB (172/255)`.
- The bar is linear in the CAT value 0–255, with a scale (1, 3, 5, 7, 9, +20, +40, +60) and a peak marker (held for 1.5 s).
- Yaesu calibration is factory-done at 14.2 MHz with AMP1; with IPO the reading is about 10 dB lower, with AMP2 about 10 dB higher.
- Conversion tables: verified for FTDX10 and FT-991A; for FT-710, FT-891 and FT-991 they are copied from FTDX10 (adjust manually in `rigs/<model>.js`).
- During transmit the TX meters (PO/SWR/ALC/COMP, see below) are polled instead of the S-meter. Nothing is polled during ATU tuning.

### TX meters (PO, SWR, ALC, COMP)
- The panel under the S-meter is always visible. In receive it shows "--" and is dimmed.
- The app also detects transmit started from the radio itself (microphone, radio PTT): in receive it asks with `TX;` about every 0.5 s. During transmit it polls `RM` (PO, SWR, ALC, COMP) about every 300 ms (the `TX;` state about every 0.9 s) and returns to the S-meter afterwards.
- **COMP** (channel `RM3`) shows speech-processor compression in SSB/AM; with the processor off the reading stays near zero.
- By default the **raw value** 0–255 is shown, e.g. `PO 128/255`. The radio returns no units and the CAT manuals give no conversion to watts or SWR.
- **Calibration (optional):** in `rigs/<model>.js` fill `meterCal` with `{ raw, value }` points (e.g. from a wattmeter: set 10/50/100 W, transmit and note the raw reading). The app interpolates linearly and shows e.g. `PO 40 W` or `SWR 1.3`. Empty arrays = raw value.
- Readings are approximate and depend on the radio, band and power – verify them with your own meter.

### Bands, modes, receive path
- **Quick band select** sets the active VFO frequency and the appropriate mode. The band list depends on the model.
- **Mode** – quick-mode buttons (LSB, USB, CW-U, FM, AM, DATA-U).
- **Preamp** (e.g. IPO/AMP1/AMP2; FT-891: IPO/AMP) and **Attenuator (ATT)** (OFF/ATT, or OFF/6/12/18 dB on FTDX10 and FT-710) – levels come from the radio profile.
- **Antenna tuner:** **ATU** toggles it, **TUNE** starts tuning (enabled when ATU is on).
- **RF power (W)** – enter a value and click **Set W**; the range comes from the profile (e.g. 5–100 W).

### PTT and transmit time limit
- **PTT (TX)** switches transmit on and off. The button shows a timer, e.g. `TRANSMITTING (TX) 0:42 / 3:00`.
- **Limit (s)** – maximum duration of a single transmission, 180 s by default, `0` = no limit. Stored separately per radio.
- At 80% of the limit the button starts blinking. When the limit is exceeded the app sends `TX0;`, plays three short beeps and writes a red warning to the log.
- `TX0;` is also sent on **Disconnect**, on a baud rate change and (best effort) when the tab is closed or reloaded. If the cable is physically unplugged the app only resets the PTT state in the UI – the radio no longer receives commands and stops transmitting only through its own TOT.

> **Note:** this is a software safeguard. If the browser freezes or the tab is in the background, the timer may be late or fail. **Also set the TOT (Time-Out Timer) in the radio's menu.**

> **RTS/DTR:** in the radio's menu set the serial-port PTT selection items (e.g. `RPTT SELECT`, `PC KEYING`, `DATA PTT SELECT`) to **OFF** or **DAKY**. With RTS/DTR selected, merely opening the port may key the transmitter. The app sets DTR=0 right after opening the port, but this does not fully protect (a short pulse may occur on open). The app does not change RTS, because radios with the `CAT RTS` menu enabled (default on FT-891, FT-991, FT-991A) may require it.

### CAT monitor (log)
- Shows frames sent (`TX ->`) and received (`RX <-`), errors and system messages – with millisecond timestamps and colors by type.
- **TX**, **RX**, **Meters** filters (S-meter, TX-meter and TX-state replies are hidden by default because they arrive several times per second).
- **Pause** stops the display (entries are buffered and shown on resume), **Clear**, **Copy** (to clipboard) and **Save .txt**.
- The log keeps the last 300 lines. It scrolls to the bottom only if you were already at the bottom.

### Auto-connect
After a successful connection the app remembers the port. After a page reload or replugging the USB cable it connects by itself, without the port picker. Each candidate gets 1.5 s to answer; a port that stays silent (e.g. the second port of a Dual CP210x) is closed and the next one is tried. **Disconnect** turns auto-connect off until the next manual connection.

### Model check (ID)
After connecting, the app asks the radio with `ID;` and compares the answer with the selected profile's `modelId` (FTDX10 `0761`, FT-710 `0800`, FT-891 `0650`, FT-991 `0570`, FT-991A `0670`). On a match a confirmation appears in the log; on a mismatch a red warning names the detected radio. The connection is not interrupted.

### Stored settings (localStorage)
Theme, language, last radio, baud rate and TX limit per radio, and auto-connect data. Everything stays local in the browser and is not sent to any server.

## File layout

```
index.html        UI and styles
app.js            logic: Web Serial, CAT queue, UI, log, PTT
i18n.js           translations (PL, EN, DE, IT, FR) and flags
rigs.js           profile registry (RIG_PROFILES, RIG_FILE_VERSIONS)
rigs/ftdx10.js    FTDX10 profile
rigs/ft710.js     FT-710 profile
rigs/ft891.js     FT-891 profile
rigs/ft991.js     FT-991 profile
rigs/ft991a.js    FT-991A profile
```

Each model is a **self-contained file** in `rigs/` – you edit its commands, parsers, modes, bands, S-meter table and preamp levels there only, without affecting other models.

### Adding a new Yaesu model
1. Copy the closest file, e.g. `rigs/ft991a.js` → `rigs/newmodel.js`.
2. Change the key in `RIG_FILE_VERSIONS.KEY` and `RIG_PROFILES.KEY` (the key must be unique) and `name`.
3. Adjust the fields: `modelId` (code from the `ID` command), `defaultBaud`, `usbVendorId`, `minFreq`/`maxFreq`, `minPower`/`maxPower`, `supportsVfoSelect`, `smeterTable`, `preampLevels`, `attLevels`, `serialSignals`, `meters`, `meterCal`, `commands`, `parsers`, `modes`, `quickModes`, `bands`.
4. Add `<script src="rigs/newmodel.js?v=…"></script>` to `index.html` after `rigs.js` and before `app.js`. The order of these lines sets the order in the radio list.

The preamp, ATT and ATU blocks hide automatically when the profile lacks the corresponding commands (`setPreamp`/`preampLevels`, `setAtt`, `setAtu`).

### Adding a language
Add an entry to `LANGUAGES` in `i18n.js` (name, `flagSvg` and the full `strings` set), following the existing ones.

## Versions and cache refresh

The version number is deliberately in many places so the browser reloads the files after a change. On every release bump it **everywhere**:

- `index.html`: `?v=` on all 8 `<script>` tags and the footer text,
- `app.js`: `APP_VERSION`,
- `rigs.js`: `RIGS_VERSION`,
- `i18n.js`: `I18N_VERSION`,
- each `rigs/<model>.js`: `RIG_FILE_VERSIONS.<KEY>`.

On startup the app compares the versions of all files with `APP_VERSION`. If any is stale (served from cache), a **"WARNING (cache)"** message listing the files appears in the log – press **Ctrl+Shift+R**.

## Troubleshooting

| Symptom | What to check |
|---|---|
| No ports in the list | CP210x driver, USB cable, Chrome/Edge browser; is the radio powered on. |
| Connected but no data | CAT baud rate in the radio = baud rate in the app; correct port selected (with two ports – "Enhanced"). |
| "Connection error", port busy | Another program is using the COM port – close it. |
| "WARNING (cache)" message | Ctrl+Shift+R; if that does not help, clear the site cache. |
| Red model-mismatch warning | The selected profile differs from the radio's model (answer to `ID;`) – select the correct transceiver. |
| Clicking VFO-B does nothing | Model without a VFO-select command (FT-891, FT-991, FT-991A) – use **A ↔ B**. |

## Limitations

- Chrome/Edge only (Web Serial API) and one radio at a time.
- Yaesu text protocol (`;`). Other manufacturers are not implemented.
- The S-meter scale for FT-710, FT-891 and FT-991 is unverified.
