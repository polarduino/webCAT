// rigs.js - Rejestr profili radiostacji CAT
// Każdy model ma własny, samodzielny plik w katalogu rigs/ (rigs/<model>.js), który dopisuje się do RIG_PROFILES.
// Kolejność wczytywania w index.html = kolejność na liście radiostacji.

const RIGS_VERSION = "0.0.11";
const RIG_PROFILES = {};
const RIG_FILE_VERSIONS = {};
