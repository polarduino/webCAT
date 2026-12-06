# WebCAT Control

[English version → README.en.md](README.en.md)

Webowy interfejs do sterowania radiostacjami Yaesu przez CAT (Web Serial API). Działa w przeglądarce, bez instalacji i bez serwera – wystarczą pliki statyczne.

**Obsługiwane radia:** FTDX10, FT-710, FT-891, FT-991, FT-991A.

## Wymagania

- Przeglądarka z Web Serial API: **Chrome lub Edge** (Firefox i Safari nie obsługują).
- Strona musi być w bezpiecznym kontekście: `https://`, `http://localhost` albo plik otwarty lokalnie (`file://`).
- Sterownik USB radia (Silicon Labs CP210x) i kabel USB do radia.
- Port COM może otworzyć tylko jeden program naraz. Zamknij inne programy korzystające z CAT (logger, WSJT-X, HRD itp.).

## Szybki start

1. W menu radia ustaw prędkość CAT taką samą jak w programie (domyślnie 38400 bps). Nazwa pozycji menu zależy od modelu.
2. Wybierz radiostację i prędkość na górnym pasku, kliknij **Połącz USB (CAT)** i wskaż port.
   - Radia z dwoma portami (np. FTDX10 – „Dual CP210x”) pokazują dwa porty COM; CAT działa na porcie „Enhanced”.
3. Po połączeniu program odczytuje stan radia, a przyciski się odblokowują.

Kolejne uruchomienia: jeśli wcześniej połączyłeś się i nie klikałeś **Rozłącz**, program sam połączy się z poprzednim portem (patrz „Auto-połączenie”).

## Obsługa

### Górny pasek
- **Radiostacja** i **prędkość (baud)** – wybór zapisuje się (prędkość osobno dla każdej stacji). Podczas połączenia wybór stacji jest zablokowany.
- **Połącz USB (CAT)** / **Rozłącz**.
- **Motyw:** jasny, ciemny, auto (wg systemu).
- **Język:** polski, angielski, niemiecki, włoski, francuski.

### VFO i częstotliwość
- **VFO-A** i **VFO-B** pokazują częstotliwości. Przewijanie **kółkiem myszy nad cyfrą** zmienia częstotliwość o krok tej cyfry (np. nad cyfrą dziesiątek kHz – o 10 kHz). Podpowiedź z krokiem pojawia się po najechaniu.
- Kliknięcie bloku VFO wybiera aktywny VFO (tylko FTDX10 i FT-710; pozostałe modele nie mają komendy wyboru VFO).
- **A ↔ B** zamienia VFO, **A = B** kopiuje A do B, **SPLIT** włącza pracę split (FT-991 i FT-991A przez komendę `FT`, pozostałe modele przez `ST`).
- Pole **Częstotliwość w Hz** + **Ustaw VFO** ustawia częstotliwość aktywnego VFO.
- Plakietka z emisją pokazuje bieżący tryb pracy.

### S-metr
- Tekst: stopnie S i wartość surowa, np. `S9+20 dB (172/255)`.
- Pasek jest liniowy względem wartości CAT 0–255, z podziałką (1, 3, 5, 7, 9, +20, +40, +60) i znacznikiem szczytu (przytrzymanie 1,5 s).
- Kalibracja Yaesu jest fabrycznie wykonana na 14,2 MHz z AMP1; przy IPO odczyt jest niższy o ok. 10 dB, przy AMP2 wyższy o ok. 10 dB.
- Tabele przeliczeniowe: zweryfikowane dla FTDX10 i FT-991A; dla FT-710, FT-891 i FT-991 skopiowane z FTDX10 (do ręcznej korekty w `rigs/<model>.js`).
- Podczas nadawania zamiast S-metru odpytywane są mierniki PO/SWR/ALC/COMP (patrz niżej). Podczas strojenia ATU nic nie jest odpytywane.

### Pomiary TX (PO, SWR, ALC, COMP)
- Panel pod S-metrem jest zawsze widoczny. W odbiorze pokazuje „--” i jest przygaszony.
- Program wykrywa nadawanie także wtedy, gdy nadajesz z radia (mikrofon, PTT radia): w odbiorze co ok. 0,5 s pyta komendą `TX;`. W nadawaniu odpytuje `RM` (PO, SWR, ALC, COMP) co ok. 300 ms (stan `TX;` co ok. 0,9 s), a po jego zakończeniu wraca do S-metru.
- **COMP** (kanał `RM3`) pokazuje kompresję procesora mowy w SSB/AM; przy wyłączonym procesorze odczyt jest bliski zeru.
- Domyślnie pokazywana jest **wartość surowa** 0–255, np. `PO 128/255`. Radio nie zwraca jednostek, a instrukcje CAT nie podają przeliczenia na waty i SWR.
- **Kalibracja (opcjonalna):** w pliku `rigs/<model>.js` wypełnij `meterCal` punktami `{ raw, value }` (np. z watomierza: ustaw moc 10/50/100 W, nadaj i zapisz odczyt surowy). Program interpoluje liniowo i pokazuje np. `PO 40 W` albo `SWR 1,3`. Puste tablice = wartość surowa.
- Odczyty są przybliżone i zależą od radia, pasma i mocy – sprawdzaj je własnym miernikiem.

### Pasma, tryby, tor odbiorczy
- **Szybki wybór pasma** ustawia częstotliwość aktywnego VFO i właściwą emisję. Lista pasm zależy od modelu.
- **Emisja (Mode)** – przyciski szybkich trybów (LSB, USB, CW-U, FM, AM, DATA-U).
- **Przedwzmacniacz** (np. IPO/AMP1/AMP2; FT-891: IPO/AMP) i **Tłumik (ATT)** (OFF/ATT albo w FTDX10 i FT-710 OFF/6/12/18 dB) – poziomy wynikają z profilu radia.
- **Skrzynka antenowa:** **ATU** włącza/wyłącza, **TUNE** uruchamia strojenie (aktywny, gdy ATU jest włączone).
- **Moc RF (W)** – wpisz wartość i kliknij **Ustaw W**; zakres wynika z profilu (np. 5–100 W).

### PTT i limit czasu nadawania
- **PTT (TX)** włącza i wyłącza nadawanie. Na przycisku widać licznik, np. `NADAWANIE (TX ON) 0:42 / 3:00`.
- **Limit (s)** – maksymalny czas jednego nadawania, domyślnie 180 s, `0` = bez limitu. Zapisywany osobno dla każdej stacji.
- Po 80% limitu przycisk zaczyna migać. Po przekroczeniu program wysyła `TX0;`, odtwarza trzy krótkie sygnały i wpisuje czerwone ostrzeżenie do logu.
- `TX0;` jest też wysyłane przy kliknięciu **Rozłącz**, zmianie prędkości portu oraz (z najlepszą starannością) przy zamknięciu lub przeładowaniu karty. Przy fizycznym odpięciu kabla program tylko zeruje stan PTT w interfejsie – radio nie dostaje już poleceń i wyłączy nadawanie dopiero po własnym TOT.

> **Uwaga:** to zabezpieczenie programowe. Gdy przeglądarka się zawiesi lub karta jest w tle, zegar może się spóźniać albo nie zadziałać. **Ustaw dodatkowo TOT (Time-Out Timer) w menu radia.**

> **RTS/DTR:** w menu radia pozycje wyboru PTT przez port szeregowy (np. `RPTT SELECT`, `PC KEYING`, `DATA PTT SELECT`) ustaw na **OFF** lub **DAKY**. Przy ustawieniu RTS/DTR samo otwarcie portu może włączyć nadawanie. Program ustawia DTR=0 zaraz po otwarciu portu, ale nie chroni to w pełni (przy otwarciu może wystąpić krótki impuls). Sygnału RTS program nie zmienia, bo radia z włączonym menu `CAT RTS` (domyślnie FT-891, FT-991, FT-991A) mogą go wymagać.

### Monitor CAT (log)
- Pokazuje ramki wysyłane (`TX ->`) i odbierane (`RX <-`), błędy i komunikaty systemu – z czasem co do milisekundy i kolorami wg typu.
- Filtry **TX**, **RX**, **Mierniki** (odpowiedzi S-metru, mierników TX i stanu nadawania są domyślnie ukryte, bo przychodzą kilka razy na sekundę).
- **Pauza** wstrzymuje wyświetlanie (wpisy są buforowane i pokazują się po wznowieniu), **Wyczyść**, **Kopiuj** (do schowka) i **Zapisz .txt**.
- Log trzyma ostatnie 300 wierszy. Przewija się na dół tylko wtedy, gdy już byłeś na dole.

### Auto-połączenie
Po udanym połączeniu program zapamiętuje port. Po odświeżeniu strony lub ponownym wpięciu USB łączy się sam, bez okna wyboru. Każdy kandydat ma 1,5 s na odpowiedź radia – port, który milczy (np. drugi port Dual CP210x), jest zamykany i sprawdzany jest następny. Przycisk **Rozłącz** wyłącza auto-połączenie do następnego ręcznego połączenia.

### Kontrola modelu (ID)
Po połączeniu program pyta radio komendą `ID;` i porównuje odpowiedź z `modelId` wybranego profilu (FTDX10 `0761`, FT-710 `0800`, FT-891 `0650`, FT-991 `0570`, FT-991A `0670`). Przy zgodności w logu pojawia się potwierdzenie, przy niezgodności czerwone ostrzeżenie z nazwą wykrytego radia. Połączenie nie jest przerywane.

### Zapisywane ustawienia (localStorage)
Motyw, język, ostatnia stacja, prędkość i limit TX osobno dla każdej stacji oraz dane auto-połączenia. Dane są lokalne w przeglądarce i nie trafiają na żaden serwer.

## Struktura plików

```
index.html        interfejs i style
app.js            logika: Web Serial, kolejka CAT, UI, log, PTT
i18n.js           tłumaczenia (PL, EN, DE, IT, FR) i flagi
rigs.js           rejestr profili (RIG_PROFILES, RIG_FILE_VERSIONS)
rigs/ftdx10.js    profil FTDX10
rigs/ft710.js     profil FT-710
rigs/ft891.js     profil FT-891
rigs/ft991.js     profil FT-991
rigs/ft991a.js    profil FT-991A
```

Każdy model ma **samodzielny plik** w `rigs/` – komendy, parsery, tryby, pasma, tabelę S-metru i poziomy preampu edytujesz tylko tam, bez wpływu na inne modele.

### Dodawanie nowego modelu Yaesu
1. Skopiuj najbliższy plik, np. `rigs/ft991a.js` → `rigs/nowy.js`.
2. Zmień klucz w `RIG_FILE_VERSIONS.KLUCZ` i `RIG_PROFILES.KLUCZ` (klucz musi być unikalny) oraz `name`.
3. Dostosuj pola: `modelId` (kod z komendy `ID`), `defaultBaud`, `usbVendorId`, `minFreq`/`maxFreq`, `minPower`/`maxPower`, `supportsVfoSelect`, `smeterTable`, `preampLevels`, `attLevels`, `serialSignals`, `meters`, `meterCal`, `commands`, `parsers`, `modes`, `quickModes`, `bands`.
4. Dopisz `<script src="rigs/nowy.js?v=…"></script>` w `index.html` po `rigs.js` i przed `app.js`. Kolejność tych linii wyznacza kolejność na liście stacji.

Bloki preampu, ATT i ATU chowają się automatycznie, jeśli profil nie ma odpowiednich komend (`setPreamp`/`preampLevels`, `setAtt`, `setAtu`).

### Dodawanie języka
W `i18n.js` dodaj wpis do `LANGUAGES` (nazwa, `flagSvg` i komplet `strings`) wzorując się na istniejących.

## Wersje i odświeżanie cache

Numer wersji jest celowo w wielu miejscach, żeby przeglądarka pobrała pliki na nowo po zmianie. Przy każdym wydaniu podbij go **wszędzie**:

- `index.html`: `?v=` przy 8 plikach `<script>` oraz napis w stopce,
- `app.js`: `APP_VERSION`,
- `rigs.js`: `RIGS_VERSION`,
- `i18n.js`: `I18N_VERSION`,
- każdy `rigs/<model>.js`: `RIG_FILE_VERSIONS.<KLUCZ>`.

Przy starcie program porównuje wersje wszystkich plików z `APP_VERSION`. Jeśli któryś jest nieaktualny (został w cache), w logu pojawia się ostrzeżenie **„UWAGA (cache)”** z listą plików – wtedy wciśnij **Ctrl+Shift+R**.

## Rozwiązywanie problemów

| Objaw | Co sprawdzić |
|---|---|
| Brak portów na liście | Sterownik CP210x, kabel USB, przeglądarka Chrome/Edge; czy radio jest włączone. |
| Połączono, ale brak danych | Prędkość CAT w radiu = prędkość w programie; czy wybrano właściwy port (przy dwóch portach – „Enhanced”). |
| „Błąd połączenia”, port zajęty | Inny program używa portu COM – zamknij go. |
| Ostrzeżenie „UWAGA (cache)” | Ctrl+Shift+R, a jeśli nie pomaga – wyczyść cache strony. |
| Czerwone ostrzeżenie o niezgodności modelu | Wybrany profil różni się od modelu radia (odpowiedź na `ID;`) – wybierz właściwą radiostację. |
| Kliknięcie VFO-B nic nie robi | Model bez komendy wyboru VFO (FT-891, FT-991, FT-991A) – użyj **A ↔ B**. |

## Ograniczenia

- Tylko Chrome/Edge (Web Serial API) i jedno radio naraz.
- Protokół tekstowy Yaesu (`;`). Obsługa innych producentów nie jest zaimplementowana.
- Skala S-metru dla FT-710, FT-891 i FT-991 jest niezweryfikowana.
