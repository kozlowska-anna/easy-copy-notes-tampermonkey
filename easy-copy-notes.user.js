// ==UserScript==
// @name         Easy-copy notes
// @namespace    https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey
// @version      1.0.0
// @description  Notes panel on every page — click a note to copy it. Alt+Shift+C opens/closes.
// @description:pl Panel z notatkami na każdej stronie — kliknij notatkę, aby ją skopiować. Alt+Shift+C otwiera/zamyka.
// @author       kozlowska-anna
// @license      MIT
// @homepageURL  https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey
// @supportURL   https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey/issues
// @match        *://*/*
// @noframes
// @run-at       document-start
// @updateURL    https://update.greasyfork.org/scripts/609099/Easy-copy%20notes.meta.js
// @downloadURL  https://update.greasyfork.org/scripts/609099/Easy-copy%20notes.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @grant        GM_addValueChangeListener
// ==/UserScript==

(function () {
  'use strict';

  const KEY = 'notatki';
  const FAB_KEY = 'pokazPrzycisk';
  const OLD_BACKUP_KEY = 'notatki_kopia';     // jedna kopia z wersji 0.5.0 (tylko do odczytu)
  const BACKUP_PREFIX = 'notatki_kopia_';     // kopie zapasowe: notatki_kopia_<czas>
  const BACKUP_LIST_KEY = 'notatki_kopie';    // lista kluczy kopii, najnowsza na końcu

  // limity importu — chronią kartę przed zamrożeniem i magazyn przed przepełnieniem
  const MAX_IMPORT_CHARS = 5 * 1024 * 1024;
  const MAX_NOTES = 5000;
  const MAX_FIELD = 100000;

  let notes = [];
  let storageBroken = false; // true = magazyn nieczytelny → zapis zablokowany, żeby go nie nadpisać
  let brokenRaw = null;       // surowa wartość, której nie dało się odczytać
  let brokenBackupOk = false; // czy jej kopia zapasowa jest zapisana i sprawdzona
  let prevFocus = null;       // element strony, który miał fokus przed otwarciem panelu
  let importGen = 0;          // numer bieżącego formularza importu — stare odczyty plików są ignorowane
  let isDirty = () => false;  // czy formularz ma niezapisane zmiany
  let editingId = null;   // null = lista, 'new' = nowa, id = edycja
  let importMode = false;
  let formCommit = null;

  // --- język interfejsu: polski, gdy przeglądarka jest po polsku; w innym przypadku angielski ---
  const LANG = /^pl\b/i.test(navigator.language || '') ? 'pl' : 'en';
  const I18N = {
    en: {
      notes: 'Notes', search: 'Search… (Enter copies the first match)', add: 'New note', close: 'Close (Esc)',
      saveFile: 'Save notes to a .json file', exp: 'Export: copy all notes as JSON to the clipboard', imp: 'Import: from a file or pasted JSON',
      count: (n) => n + (n === 1 ? ' note' : ' notes'),
      noResults: 'No results', empty: 'No notes yet — click ＋',
      clickToCopy: 'Click to copy:', up: 'Move up', down: 'Move down', edit: 'Edit', del: 'Delete',
      copied: 'Copied: ', confirmDel: (t) => 'Delete note “' + t + '”?',
      name: 'Name (optional)', text: 'Text to copy', cancel: 'Cancel', saveNote: 'Save (Ctrl+Enter)', noColor: 'No color',
      added: (n, skipped) => 'Added ' + n + (skipped ? ', skipped ' + skipped : ''), badJson: 'This doesn’t look like a notes export (JSON).', savedAs: 'Downloading ',
      tooBig: 'This file is too big to import (max 5 MB, 5000 notes).', saveFailed: 'Couldn’t save notes — browser storage may be full. Nothing was changed.',
      broken: 'Some saved notes couldn’t be read. To protect them, saving is paused. A backup copy of the raw data was saved.',
      brokenNoBackup: 'Some saved notes couldn’t be read. To protect them, saving is paused. A backup copy could NOT be saved — copy or download the raw data before changing anything.',
      copyRaw: 'Copy raw data to the clipboard', rawCopied: 'Raw data copied', downloadRaw: 'Download raw data as a file',
      salvage: (n) => 'Keep the ' + n + ' readable notes (the raw data stays in the backup)',
      reset: 'Start with an empty list (the raw data stays in the backup)',
      confirmSalvage: (n) => 'Keep only the ' + n + ' readable notes? The full raw data stays in the backup.',
      confirmReset: 'Start with an empty list? The full raw data stays in the backup.',
      confirmNoBackup: 'No backup copy could be saved. If you continue, the unreadable data will be lost unless you copied or downloaded it. Continue?',
      menuBackup: 'Copy the latest backup to the clipboard', backupCopied: 'Latest backup copied to the clipboard.', noBackup: 'There is no backup.',
      brokenWhileEditing: 'Saved notes became unreadable — saving is paused. Your draft is kept; copy it before closing.',
      discard: 'Discard unsaved changes?',
      dialog: 'Easy-copy notes', status: 'Status',
      pastePh: 'Paste JSON from an export or pick a file 📂', pick: 'Load from a .json file', doImport: 'Import (adds, never deletes)',
      exported: 'Export copied to clipboard', menuOpen: 'Open notes (Alt+Shift+C)', menuFab: 'Show/hide the notes button',
      colors: { roz: 'Pink', zolty: 'Yellow', mieta: 'Mint', blekit: 'Blue', lawenda: 'Lavender' },
    },
    pl: {
      notes: 'Notatki', search: 'Szukaj… (Enter kopiuje pierwszą)', add: 'Nowa notatka', close: 'Zamknij (Esc)',
      saveFile: 'Zapisz notatki do pliku .json na dysku', exp: 'Eksport: kopiuje wszystkie notatki jako JSON do schowka', imp: 'Import: z pliku albo wklejony JSON',
      count: (n) => n + ' ' + (n === 1 ? 'notatka' : ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'notatki' : 'notatek')),
      noResults: 'Brak wyników', empty: 'Brak notatek — kliknij ＋',
      clickToCopy: 'Kliknij, aby skopiować:', up: 'Wyżej', down: 'Niżej', edit: 'Edytuj', del: 'Usuń',
      copied: 'Skopiowano: ', confirmDel: (t) => 'Usunąć notatkę „' + t + '”?',
      name: 'Nazwa (opcjonalnie)', text: 'Tekst do kopiowania', cancel: 'Anuluj', saveNote: 'Zapisz (Ctrl+Enter)', noColor: 'Bez koloru',
      added: (n, skipped) => 'Dodano ' + n + (skipped ? ', pominięto ' + skipped : ''), badJson: 'To nie wygląda na eksport notatek (JSON).', savedAs: 'Pobieranie ',
      tooBig: 'Ten plik jest za duży do importu (maks. 5 MB, 5000 notatek).', saveFailed: 'Nie udało się zapisać notatek — pamięć przeglądarki może być pełna. Nic nie zmieniono.',
      broken: 'Części zapisanych notatek nie da się odczytać. Żeby ich nie nadpisać, zapis jest wstrzymany. Kopia zapasowa surowych danych została zapisana.',
      brokenNoBackup: 'Części zapisanych notatek nie da się odczytać. Żeby ich nie nadpisać, zapis jest wstrzymany. NIE udało się zapisać kopii zapasowej — skopiuj albo pobierz surowe dane, zanim cokolwiek zmienisz.',
      copyRaw: 'Skopiuj surowe dane do schowka', rawCopied: 'Surowe dane w schowku', downloadRaw: 'Pobierz surowe dane jako plik',
      salvage: (n) => 'Zostaw tylko czytelne notatki (' + n + '); surowe dane zostają w kopii',
      reset: 'Zacznij od pustej listy (surowe dane zostają w kopii)',
      confirmSalvage: (n) => 'Zostawić tylko czytelne notatki (' + n + ')? Pełne surowe dane zostają w kopii zapasowej.',
      confirmReset: 'Zacząć od pustej listy? Pełne surowe dane zostają w kopii zapasowej.',
      confirmNoBackup: 'Nie udało się zapisać kopii zapasowej. Jeśli przejdziesz dalej, nieczytelne dane przepadną, chyba że je skopiowałaś lub pobrałaś. Kontynuować?',
      menuBackup: 'Skopiuj najnowszą kopię zapasową do schowka', backupCopied: 'Najnowsza kopia zapasowa jest w schowku.', noBackup: 'Nie ma żadnej kopii zapasowej.',
      brokenWhileEditing: 'Zapisane notatki stały się nieczytelne — zapis wstrzymany. Szkic zostaje; skopiuj go przed zamknięciem.',
      discard: 'Odrzucić niezapisane zmiany?',
      dialog: 'Easy-copy notes', status: 'Status',
      pastePh: 'Wklej JSON z eksportu albo wybierz plik 📂', pick: 'Wczytaj z pliku .json', doImport: 'Importuj (dopisuje, nie kasuje)',
      exported: 'Eksport w schowku', menuOpen: 'Otwórz notatki (Alt+Shift+C)', menuFab: 'Pokaż/ukryj przycisk notatek',
      colors: { roz: 'Róż', zolty: 'Żółty', mieta: 'Mięta', blekit: 'Błękit', lawenda: 'Lawenda' },
    },
  };
  const T = I18N[LANG];

  // 5 pastelowych kolorów notatek (klucz zapisywany w notatce → kolor)
  const COLORS = {
    roz:     ['#F7B8C8', T.colors.roz],
    zolty:   ['#F9E58C', T.colors.zolty],
    mieta:   ['#A8E3C4', T.colors.mieta],
    blekit:  ['#A9D0F5', T.colors.blekit],
    lawenda: ['#CDBDF2', T.colors.lawenda],
  };
  notes = load();

  // Zapisana/importowana notatka → rekord albo null. NIC nie jest po cichu zmieniane ani gubione:
  // nieznane pola i nieznane kolory zostają (zgodność z przyszłymi wersjami); odrzucamy tylko
  // rekordy, których nie da się bezpiecznie pokazać (brak tekstu, pola złego typu).
  function normalize(a) {
    if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.text !== 'string') return null;
    if (a.title != null && typeof a.title !== 'string') return null;
    if (a.color != null && typeof a.color !== 'string') return null;
    if (a.id != null && typeof a.id !== 'string') return null;
    const n = {};
    for (const k of Object.keys(a)) if (k !== '__proto__') n[k] = a[k];
    n.title = a.title || '';
    n.color = a.color || '';
    return n;
  }

  // Stabilne id dla notatek bez id albo ze zdublowanym id: wyliczane z treści, więc każdy
  // odczyt daje to samo id, a pierwszy zapis je utrwala (bez zapisu w trakcie odczytu).
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return (h >>> 0).toString(36);
  }
  // treść rekordu bez id, z posortowanymi kluczami — niezależna od kolejności w tablicy
  function canonical(n) {
    const sortDeep = (v) => {
      if (Array.isArray(v)) return v.map(sortDeep);
      if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => { if (k !== '__proto__') o[k] = sortDeep(v[k]); }); return o; }
      return v;
    };
    const c = {};
    Object.keys(n).sort().forEach(k => { if (k !== 'id' && k !== '__proto__') c[k] = sortDeep(n[k]); });
    return JSON.stringify(c);
  }
  // Id nie zależą od kolejności: notatka bez id dostaje id z hasha pełnej treści (licznik tylko dla
  // identycznych rekordów, które są wymienne); zdublowane id zostaje przy rekordzie o „najmniejszej” treści.
  function fixIds(list) {
    const canon = list.map(canonical);
    const owner = {};
    list.forEach((n, i) => {
      if (!n.id) return;
      const o = owner[n.id];
      if (o === undefined || canon[i] < canon[o]) owner[n.id] = i;
    });
    const taken = new Set(Object.keys(owner));
    const occ = {};
    list.forEach((n, i) => {
      if (n.id && owner[n.id] === i) return;
      const base = 'm' + hash(canon[i]);
      let id;
      do { occ[base] = (occ[base] || 0) + 1; id = base + '-' + occ[base]; } while (taken.has(id));
      n.id = id;
      taken.add(id);
    });
    return list;
  }

  // indeks kopii: tylko klucze kopii (nigdy klucze aplikacji), bez powtórzeń
  function backupKeys() {
    try {
      const v = JSON.parse(GM_getValue(BACKUP_LIST_KEY, '[]'));
      if (!Array.isArray(v)) return [];
      return [...new Set(v.filter(k => typeof k === 'string' && k.startsWith(BACKUP_PREFIX) && k.length > BACKUP_PREFIX.length))];
    } catch (e) { return []; }
  }
  function latestBackup() {
    const keys = backupKeys();
    for (let i = keys.length - 1; i >= 0; i--) { const v = GM_getValue(keys[i], null); if (typeof v === 'string' && v) return v; }
    const old = GM_getValue(OLD_BACKUP_KEY, null);
    return typeof old === 'string' && old ? old : null;
  }
  // czy dokładnie te surowe dane są teraz w którejś kopii (sprawdzane za każdym razem od nowa)
  function backupExists(str) {
    if (typeof str !== 'string') return false;
    return backupKeys().some(k => GM_getValue(k, null) === str) || GM_getValue(OLD_BACKUP_KEY, null) === str;
  }
  // Zapisuje surowe dane jako NOWĄ kopię pod wolnym, losowym kluczem i sprawdza ją odczytem.
  // Kopie nigdy nie są kasowane automatycznie. Zwraca true tylko wtedy, gdy kopia na pewno istnieje
  // i jest w indeksie.
  function keepBackup(raw) {
    try {
      const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
      if (typeof str !== 'string') return false;
      if (backupExists(str)) return true;
      let key, tries = 0;
      do {
        key = BACKUP_PREFIX + Date.now() + '_' + Math.random().toString(36).slice(2, 10);
        if (++tries > 20) return false;
      } while (GM_getValue(key, null) !== null);
      GM_setValue(key, str);
      if (GM_getValue(key, null) !== str) return false;
      // indeks czytany tuż przed zapisem i scalany — nie gubi kopii dopisanych przez inną kartę
      const keys = backupKeys();
      if (!keys.includes(key)) keys.push(key);
      GM_setValue(BACKUP_LIST_KEY, JSON.stringify(keys));
      return backupKeys().includes(key);
    } catch (e) { return false; }
  }

  function enterBroken(raw) {
    storageBroken = true;
    brokenRaw = raw;
    brokenBackupOk = keepBackup(raw);
    return [];
  }

  // czytelne notatki z surowych danych (do opcji „zostaw czytelne”)
  function salvageable(raw) {
    try {
      const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(arr) ? fixIds(arr.map(normalize).filter(Boolean)) : [];
    } catch (e) { return []; }
  }

  // Jeden rekord nie do odczytania = cały magazyn w trybie naprawy. Nic nie jest zapisywane,
  // dopóki użytkownik sam nie wybierze, co zrobić.
  function load() {
    let raw;
    try { raw = GM_getValue(KEY, '[]'); } catch (e) { return enterBroken(undefined); }
    let arr;
    try { arr = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return enterBroken(raw); }
    if (!Array.isArray(arr)) return enterBroken(raw);
    const out = [];
    for (const a of arr) { const n = normalize(a); if (!n) return enterBroken(raw); out.push(n); }
    storageBroken = false; brokenRaw = null;
    return fixIds(out);
  }

  function writeVerified(list) {
    const str = JSON.stringify(list);
    GM_setValue(KEY, str);
    if (GM_getValue(KEY, null) !== str) throw new Error('verify failed');
  }

  // zwraca true, gdy zapis się udał; przy błędzie nic nie zmienia w magazynie
  function save() {
    if (storageBroken) { alert(brokenBackupOk ? T.broken : T.brokenNoBackup); return false; }
    try {
      writeVerified(notes);
      return true;
    } catch (e) {
      alert(T.saveFailed);
      notes = load();
      return false;
    }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function copy(text) {
    try { GM_setClipboard(text, 'text'); return Promise.resolve(); }
    catch (e) { return navigator.clipboard.writeText(text); }
  }

  // ---------- DOM (shadow, żeby style strony nie mieszały) ----------
  const host = document.createElement('div');
  host.style.cssText = 'all:initial !important;position:fixed !important;z-index:2147483647 !important;bottom:0 !important;right:0 !important;display:block !important;visibility:visible !important;';
  const root = host.attachShadow({ mode: 'closed' });
  // Style przez CSSStyleSheet (adoptedStyleSheets), a nie <style>: strony z CSP
  // (np. default-src 'self') blokują osadzone <style>, ale nie arkusze tworzone w JS.
  const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: system-ui, "Segoe UI", sans-serif; }
  .wrap {
    --bg:#ffffff; --fg:#1b1f24; --muted:#667085; --line:#e4e7ec; --hover:#f2f4f7;
    --accent:#0891b2; --accent-fg:#ffffff; --ok:#16a34a; --danger:#dc2626;
  }
  @media (prefers-color-scheme: dark) {
    .wrap { --bg:#16191d; --fg:#e6e8eb; --muted:#98a2b3; --line:#2b3036; --hover:#20252b;
            --accent:#22d3ee; --accent-fg:#0b1215; }
  }
  .fab {
    position:fixed; right:16px; bottom:16px; width:40px; height:40px; border-radius:50%;
    border:none; padding:0; cursor:pointer; background:transparent;
    box-shadow:0 2px 8px rgba(0,0,0,.25); opacity:.75; transition:opacity .15s;
  }
  .fab:hover { opacity:1; }
  .fab svg { display:block; width:40px; height:40px; }
  /* ikona w stylu CPB: jasna (błękit, same obwódki) w trybie jasnym, granatowa w ciemnym */
  .fab .ic-dark { display:none; }
  @media (prefers-color-scheme: dark) {
    .fab .ic-light { display:none; }
    .fab .ic-dark { display:block; }
  }
  .fab.hidden { display:none; }
  .panel {
    position:fixed; right:16px; bottom:64px; width:360px; max-width:calc(100vw - 32px);
    max-height:min(70vh, 560px); display:none; flex-direction:column;
    background:var(--bg); color:var(--fg); border:1px solid var(--line); border-radius:12px;
    box-shadow:0 8px 32px rgba(0,0,0,.25); font-size:14px; overflow:hidden;
  }
  .panel.open { display:flex; }
  .head { display:flex; gap:6px; padding:10px; border-bottom:1px solid var(--line); }
  input, textarea {
    width:100%; padding:7px 9px; border:1px solid var(--line); border-radius:8px;
    background:var(--bg); color:var(--fg); font-size:14px; outline:none;
  }
  input:focus, textarea:focus { border-color:var(--accent); }
  textarea { min-height:140px; resize:vertical; font-family:ui-monospace, Consolas, monospace; font-size:13px; }
  .ib {
    flex:none; width:32px; height:32px; border:none; border-radius:8px; cursor:pointer;
    background:transparent; color:var(--fg); font-size:16px; line-height:1;
    display:inline-flex; align-items:center; justify-content:center;
  }
  .ib:hover { background:var(--hover); }
  .ib.copy { color:var(--accent); font-size:18px; }
  .ib.done { color:var(--ok); }
  .ib.del:hover { color:var(--danger); }
  .body { flex:1; min-height:0; display:flex; flex-direction:column; }
  .list { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:4px; }
  .row { position:relative; display:flex; align-items:center; gap:4px; padding:6px 10px; min-height:44px; border-radius:8px; cursor:pointer; }
  .row:hover { background:var(--hover); }
  .row .txt { flex:1; min-width:0; }
  .row .t { font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .row .p { color:var(--muted); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  /* przyciski ↑ ↓ ✎ 🗑 jako nakładka — nie zmieniają rozmiaru wiersza, nic się nie przesuwa */
  .row .acts { position:absolute; right:6px; top:50%; transform:translateY(-50%); display:flex; gap:2px;
    padding:2px; background:var(--bg); border:1px solid var(--line); border-radius:8px;
    box-shadow:0 2px 6px rgba(0,0,0,.12); visibility:hidden; opacity:0; transition:opacity .12s; }
  .row:hover .acts { visibility:visible; opacity:1; }
  .row:focus-within .acts { visibility:visible; opacity:1; }
  .row .txt { border-radius:6px; }
  .row .txt:focus-visible { outline:2px solid #4da9e8; outline-offset:2px; }
  /* tryb naprawy: zwykłe przyciski danych są ukryte, żeby nie dało się wyeksportować pustej listy */
  .panel.broken-mode .search, .panel.broken-mode .add,
  .panel.broken-mode .foot .save, .panel.broken-mode .foot .exp, .panel.broken-mode .foot .imp { display:none; }
  .row .acts .ib { width:28px; height:28px; font-size:14px; }
  .broken { padding:14px; color:var(--fg); font-size:13px; line-height:1.4; }
  .broken .btns { justify-content:flex-start; margin-top:10px; }
  .empty { color:var(--muted); padding:16px; text-align:center; }
  .form { display:flex; flex-direction:column; gap:8px; padding:10px; overflow:auto; }
  .foot { display:flex; justify-content:space-between; align-items:center; gap:4px;
          padding:6px 10px; border-top:1px solid var(--line); color:var(--muted); font-size:12px; }
  /* komunikat zawsze w jednej linii (długi → wielokropek), żeby stopka nie zmieniała wysokości */
  .foot .info { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .foot > span:last-child { flex:none; white-space:nowrap; }
  .btns { display:flex; gap:4px; justify-content:flex-end; }
  /* tryb jasny: kolorowa ramka; tryb ciemny: delikatne wypełnienie + pasek z lewej */
  .row { margin-bottom:4px; }
  .row.col { box-shadow:inset 0 0 0 2px var(--c); }
  .row.col:hover { background:var(--hover); }
  @media (prefers-color-scheme: dark) {
    .row { margin-bottom:0; }
    .row.col { background:color-mix(in srgb, var(--c) 18%, transparent); box-shadow:inset 4px 0 0 var(--c); }
    .row.col:hover { background:color-mix(in srgb, var(--c) 30%, transparent); }
  }
  /* błysk po skopiowaniu — niebieski jak ikona przycisku (CPB) */
  .row.copied, .row.col.copied { background:color-mix(in srgb, #4da9e8 30%, transparent); box-shadow:inset 0 0 0 2px #4da9e8; transition:background .15s; }
  .colors { display:flex; gap:8px; align-items:center; padding:2px 2px; }
  .sw { width:22px; height:22px; border-radius:50%; cursor:pointer; padding:0;
        border:1px solid var(--line); background:var(--c, transparent); color:var(--muted);
        font-size:12px; line-height:1; display:inline-flex; align-items:center; justify-content:center; }
  .sw:hover { transform:scale(1.12); }
  .sw.on { outline:2px solid var(--accent); outline-offset:2px; }
`;
  root.innerHTML = (`
<div class="wrap">
  <button class="fab" title="${T.notes} (Alt+Shift+C)" aria-label="${T.notes}">
    <svg class="ic-light" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19.5" fill="#e6f3fd" stroke="#73c7fa" stroke-width="1"/><rect x="9.5" y="8.5" width="13.5" height="16.5" rx="2.5" fill="#e6f3fd" stroke="#4da9e8" stroke-width="1.6"/><rect x="16" y="13.5" width="14.5" height="17.5" rx="2.5" fill="#e6f3fd" stroke="#2d77c5" stroke-width="1.6"/><path d="M19.5 19h7.5M19.5 22h7.5M19.5 25h5" stroke="#4da9e8" stroke-width="1.3" stroke-linecap="round"/></svg>
    <svg class="ic-dark" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19.5" fill="#0a223b" stroke="#2d77c5" stroke-width="1"/><rect x="9.5" y="8.5" width="13.5" height="16.5" rx="2.5" fill="#102d4b" stroke="#4da9e8" stroke-width="1.6"/><rect x="16" y="13.5" width="14.5" height="17.5" rx="2.5" fill="#0a223b" stroke="#73c7fa" stroke-width="1.6"/><path d="M19.5 19h7.5M19.5 22h7.5M19.5 25h5" stroke="#8097b8" stroke-width="1.3" stroke-linecap="round"/></svg>
  </button>
  <div class="panel" role="dialog" aria-label="${T.dialog}">
    <div class="head">
      <input class="search" placeholder="${T.search}" aria-label="${T.search}">
      <button class="ib add" title="${T.add}" aria-label="${T.add}">＋</button>
      <button class="ib close" title="${T.close}" aria-label="${T.close}">✕</button>
    </div>
    <div class="body"></div>
    <div class="foot">
      <span class="info" role="status" aria-live="polite"></span>
      <span>
        <button class="ib save" title="${T.saveFile}" aria-label="${T.saveFile}">💾</button>
        <button class="ib exp" title="${T.exp}" aria-label="${T.exp}">⇩</button>
        <button class="ib imp" title="${T.imp}" aria-label="${T.imp}">⇧</button>
      </span>
    </div>
  </div>
</div>`);
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    root.adoptedStyleSheets = [sheet];
  } catch (e) { // starsze przeglądarki bez adoptedStyleSheets
    const st = document.createElement('style'); st.textContent = CSS; root.prepend(st);
  }

  const $ = (s) => root.querySelector(s);
  const fab = $('.fab'), panel = $('.panel'), body = $('.body'), search = $('.search'), info = $('.info');
  new MutationObserver(() => { info.title = info.textContent; }).observe(info, { childList: true, characterData: true, subtree: true });

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function ibtn(cls, icon, label) {
    const b = el('button', cls, icon);
    b.title = label; b.setAttribute('aria-label', label);
    return b;
  }

  function flash(btn) {
    const old = btn.textContent;
    btn.textContent = '✓'; btn.classList.add('done');
    setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 900);
  }

  function filtered() {
    const q = search.value.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(n => (n.title + '\n' + n.text).toLowerCase().includes(q));
  }

  function downloadText(text, name) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    root.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    info.textContent = T.savedAs + name;
  }
  function stamp() {
    const d = new Date(), p2 = (v) => String(v).padStart(2, '0');
    return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  }

  function renderBroken() {
    const rawStr = typeof brokenRaw === 'string' ? brokenRaw : String(JSON.stringify(brokenRaw));
    const keep = salvageable(brokenRaw);
    const box = el('div', 'broken', brokenBackupOk ? T.broken : T.brokenNoBackup);
    const btns = el('div', 'btns');
    const cp = ibtn('ib', '⧉', T.copyRaw);
    const dl = ibtn('ib', '💾', T.downloadRaw);
    btns.append(cp, dl);
    const sv = keep.length ? ibtn('ib', '✔', T.salvage(keep.length)) : null;
    if (sv) btns.append(sv);
    const reset = ibtn('ib del', '🗑', T.reset);
    btns.append(reset);
    box.append(btns);
    body.append(box);
    cp.addEventListener('click', () => copy(rawStr).then(() => { info.textContent = T.rawCopied; }));
    dl.addEventListener('click', () => downloadText(rawStr, 'easy-copy-notes-raw-' + stamp() + '.json'));
    // każde wyjście z trybu naprawy: najpierw pewna kopia albo świadoma zgoda użytkownika
    const replaceWith = (list, question) => {
      brokenBackupOk = backupExists(rawStr) || keepBackup(brokenRaw);
      if (!confirm(brokenBackupOk ? question : T.confirmNoBackup)) return;
      // dane mogły się zmienić w innej karcie w trakcie pytania — wtedy nic nie nadpisujemy
      if (GM_getValue(KEY, undefined) !== brokenRaw) { notes = load(); render(); return; }
      if (brokenBackupOk && !backupExists(rawStr)) { // kopia zniknęła w międzyczasie
        brokenBackupOk = keepBackup(brokenRaw);
        if (!brokenBackupOk && !confirm(T.confirmNoBackup)) return;
      }
      try { writeVerified(list); } catch (e) { alert(T.saveFailed); return; }
      notes = load(); render();
    };
    if (sv) sv.addEventListener('click', () => replaceWith(keep, T.confirmSalvage(keep.length)));
    reset.addEventListener('click', () => replaceWith([], T.confirmReset));
  }

  function render() {
    importGen++;
    body.replaceChildren();
    isDirty = () => false;
    info.textContent = T.count(notes.length);
    panel.classList.toggle('broken-mode', storageBroken);
    if (storageBroken) { editingId = null; importMode = false; return renderBroken(); }
    if (importMode) return renderImport();
    if (editingId) return renderForm();

    const list = el('div', 'list');
    const items = filtered();
    if (!items.length) {
      list.append(el('div', 'empty', notes.length ? T.noResults : T.empty));
    }
    items.forEach((n, i) => {
      const row = el('div', 'row');
      row.dataset.id = n.id;
      row.title = T.clickToCopy + '\n' + n.text;
      if (COLORS[n.color]) { row.classList.add('col'); row.style.setProperty('--c', COLORS[n.color][0]); }
      const txt = el('div', 'txt');
      txt.tabIndex = 0;
      txt.setAttribute('role', 'button');
      txt.setAttribute('aria-label', T.clickToCopy + ' ' + (n.title || n.text.split('\n')[0]).slice(0, 80));
      txt.append(el('div', 't', n.title || n.text.split('\n')[0]));
      if (n.title) txt.append(el('div', 'p', n.text.replace(/\s+/g, ' ')));

      const acts = el('div', 'acts');
      const up = ibtn('ib', '↑', T.up);
      const down = ibtn('ib', '↓', T.down);
      const ed = ibtn('ib', '✎', T.edit);
      const del = ibtn('ib del', '🗑', T.del);
      acts.append(up, down, ed, del);


      // klik w notatkę kopiuje; potwierdzenie: krótki niebieski błysk wiersza + napis na dole
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        copy(n.text).then(() => {
          row.classList.add('copied');
          setTimeout(() => row.classList.remove('copied'), 700);
          info.textContent = T.copied + (n.title || n.text.split('\n')[0]).slice(0, 30);
        });
      });
      const move = (dir) => (e) => {
        e.stopPropagation();
        notes = load();
        const idx = notes.findIndex(z => z.id === n.id);
        const to = idx + dir;
        if (idx < 0 || to < 0 || to >= notes.length) return;
        [notes[to], notes[idx]] = [notes[idx], notes[to]];
        const l = root.querySelector('.list'); const keep = l ? l.scrollTop : 0;
        save(); render();
        const l2 = root.querySelector('.list'); if (l2) l2.scrollTop = keep; // nie skacz na górę listy
        const moved = l2 && [...l2.children].find(c => c.dataset && c.dataset.id === n.id); if (moved) moved.querySelector('.txt').focus(); // fokus idzie za notatką
      };
      up.addEventListener('click', move(-1));
      down.addEventListener('click', move(1));
      ed.addEventListener('click', (e) => { e.stopPropagation(); editingId = n.id; render(); });
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (confirm(T.confirmDel(n.title || n.text.slice(0, 30)))) {
          notes = load().filter(x => x.id !== n.id); save(); render();
        }
      });

      row.append(txt, acts);
      list.append(row);
    });
    body.append(list);
  }

  function renderForm() {
    const n = editingId === 'new' ? { title: '', text: '', color: '' } : notes.find(x => x.id === editingId);
    if (!n) { editingId = null; return render(); }
    const form = el('div', 'form');
    const t = el('input'); t.placeholder = T.name; t.value = n.title; t.setAttribute('aria-label', T.name);
    const x = el('textarea'); x.placeholder = T.text; x.value = n.text; x.setAttribute('aria-label', T.text);
    const btns = el('div', 'btns');
    const cancel = ibtn('ib', '✕', T.cancel);
    const ok = ibtn('ib copy', '✔', T.saveNote);
    btns.append(cancel, ok);
    let color = n.color || ''; // także kolor nieznany tej wersji — zostaje, jeśli go nie zmienisz
    const startColor = color;
    isDirty = () => t.value !== n.title || x.value !== n.text || color !== startColor;
    const colors = el('div', 'colors');
    [''].concat(Object.keys(COLORS)).forEach((key) => {
      const sw = el('button', 'sw' + (key === color ? ' on' : ''), key ? '' : '∅');
      sw.title = key ? COLORS[key][1] : T.noColor;
      sw.setAttribute('aria-label', sw.title);
      sw.setAttribute('aria-pressed', String(key === color));
      if (key) sw.style.setProperty('--c', COLORS[key][0]);
      sw.addEventListener('click', () => {
        color = key;
        colors.querySelectorAll('.sw').forEach(b => { b.classList.toggle('on', b === sw); b.setAttribute('aria-pressed', String(b === sw)); });
      });
      colors.append(sw);
    });
    form.append(t, x, colors, btns);
    body.append(form);

    const commit = () => {
      if (!x.value.trim()) { x.focus(); return; }
      const wasNew = editingId === 'new';
      notes = load(); // świeży stan — mogła się zmienić w innej karcie
      const cur = wasNew ? null : notes.find(z => z.id === editingId);
      if (cur) Object.assign(cur, { title: t.value.trim(), text: x.value, color });
      // nowa notatka albo edytowana usunięta w międzyczasie w innej karcie → zapis jako nowa (z nowym id)
      else notes.push({ id: uid(), title: t.value.trim(), text: x.value, color });
      if (!save()) return; // przy błędzie formularz zostaje, nic nie ginie
      editingId = null; render(); search.focus();
      if (wasNew) { const l = root.querySelector('.list'); if (l) l.scrollTop = l.scrollHeight; } // pokaż nową notatkę na dole
    };
    ok.addEventListener('click', commit);
    cancel.addEventListener('click', leave(() => { editingId = null; render(); }));
    formCommit = commit;
    (editingId === 'new' ? x : t).focus();
  }

  // dopisuje notatki z JSON (pomija takie, które już są)
  function importJson(textJson) {
    if (typeof textJson !== 'string' || textJson.length > MAX_IMPORT_CHARS) { alert(T.tooBig); return; }
    let arr;
    try { arr = JSON.parse(textJson); } catch (e) { alert(T.badJson); return; }
    if (!Array.isArray(arr)) { alert(T.badJson); return; }
    if (arr.length > MAX_NOTES) { alert(T.tooBig); return; }
    // najpierw cała walidacja, dopiero potem zmiana stanu
    const incoming = [];
    let skipped = 0;
    arr.forEach(a => {
      const c = normalize(a);
      if (!c || c.text.length > MAX_FIELD || c.title.length > MAX_FIELD) { skipped++; return; }
      incoming.push(c);
    });
    if (!incoming.length && arr.length) { alert(T.badJson); return; }
    notes = load();
    if (storageBroken) { alert(brokenBackupOk ? T.broken : T.brokenNoBackup); render(); return; }
    // najpierw usuń duplikaty (z zapisanymi i między sobą), dopiero potem sprawdź limit
    const have = new Set(notes.map(n => n.title + '\u0000' + n.text));
    const toAdd = [];
    incoming.forEach(c => {
      const k = c.title + '\u0000' + c.text;
      if (have.has(k)) return;
      have.add(k);
      const o = { id: uid() };
      for (const key of Object.keys(c)) if (key !== 'id') o[key] = c[key];
      toAdd.push(o);
    });
    if (notes.length + toAdd.length > MAX_NOTES) { alert(T.tooBig); return; }
    notes.push(...toAdd);
    if (!save()) return;
    importMode = false; render(); info.textContent = T.added(toAdd.length, skipped);
  }

  function exportJson() {
    return JSON.stringify(notes.map((n) => {
      const o = {};
      for (const k of Object.keys(n)) if (k !== 'id' && !(k === 'color' && !n.color)) o[k] = n[k];
      return o;
    }), null, 2);
  }

  // zapis do pliku easy-copy-notes-RRRR-MM-DD.json (trafia do folderu Pobrane)
  function saveFile() {
    notes = load();
    if (storageBroken) { render(); return; }
    downloadText(exportJson(), 'easy-copy-notes-' + stamp() + '.json');
  }

  function renderImport() {
    const form = el('div', 'form');
    const x = el('textarea'); x.placeholder = T.pastePh; x.setAttribute('aria-label', T.pastePh);
    const gen = importGen;
    let reading = false;
    isDirty = () => reading || x.value.trim() !== '';
    const btns = el('div', 'btns');
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.style.display = 'none';
    const pick = ibtn('ib', '📂', T.pick);
    const spacer = el('span'); spacer.style.flex = '1';
    const cancel = ibtn('ib', '✕', T.cancel);
    const ok = ibtn('ib copy', '✔', T.doImport);
    btns.append(pick, spacer, cancel, ok, file);
    form.append(x, btns);
    body.append(form);
    pick.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (!f) return;
      if (f.size > MAX_IMPORT_CHARS) { alert(T.tooBig); file.value = ''; return; }
      reading = true;
      f.text().then((txt) => {
        reading = false;
        if (gen !== importGen || !importMode) return; // formularz już zamknięty — nie importujemy
        importJson(txt);
      }, () => { reading = false; });
      file.value = ''; // ten sam plik można wybrać ponownie
    });
    ok.addEventListener('click', () => importJson(x.value));
    cancel.addEventListener('click', leave(() => { importMode = false; render(); }));
    x.focus();
  }

  function leave(fn) {
    return (...args) => {
      if (isDirty() && !confirm(T.discard)) return;
      isDirty = () => false;
      fn(...args);
    };
  }

  function open() {
    if (panel.classList.contains('open')) { // już otwarty: nie przerysowuj (nie zgub formularza), tylko daj fokus
      (root.querySelector('.form textarea, .form input') || root.querySelector('.broken button') || search).focus();
      return;
    }
    const a = document.activeElement;
    prevFocus = a && a !== host && a !== document.body && a !== document.documentElement ? a : null;
    attach(); notes = load(); panel.classList.add('open'); render();
    body.scrollTop = 0; const l = root.querySelector('.list'); if (l) l.scrollTop = 0;
    if (!storageBroken) { search.focus(); search.select(); }
    else { const b = root.querySelector('.broken button'); if (b) b.focus(); }
  }
  function close() {
    if (isDirty() && !confirm(T.discard)) return;
    const hadFocus = root.activeElement != null;
    panel.classList.remove('open'); editingId = null; importMode = false; isDirty = () => false;
    if (hadFocus) {
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') prevFocus.focus();
      else if (!fab.classList.contains('hidden')) fab.focus();
    }
    prevFocus = null;
  }
  function toggle() { panel.classList.contains('open') ? close() : open(); }

  fab.addEventListener('click', toggle);
  $('.close').addEventListener('click', close);
  $('.add').addEventListener('click', leave(() => { importMode = false; editingId = 'new'; render(); }));
  $('.exp').addEventListener('click', (e) => {
    copy(exportJson())
      .then(() => { flash(e.currentTarget || $('.exp')); info.textContent = T.exported; });
  });
  $('.save').addEventListener('click', saveFile);
  $('.imp').addEventListener('click', leave(() => { editingId = null; importMode = true; render(); }));
  // --- izolacja od strony ---
  // Niektóre strony (np. ChatGPT) łapią klawisze i wklejanie z całego dokumentu
  // i przerzucają je do swojego pola. Skrypt startuje przed stroną (document-start),
  // więc jego nasłuch na window w fazie capture jest pierwszy: zdarzenia z panelu
  // obsługujemy sami i nie przepuszczamy dalej. Domyślna akcja (wpisanie znaku,
  // wklejenie) dzieje się normalnie, bo nie robimy preventDefault.
  const isToggle = (e) => e.altKey && e.shiftKey && (e.key === 'C' || e.key === 'c' || e.code === 'KeyC');

  function onPanelKeydown(e, t) {
    if (e.isTrusted && isToggle(e)) { e.preventDefault(); toggle(); return; }
    if (e.key === 'Escape') { close(); return; }
    if (t === search && e.key === 'Enter') {
      const first = filtered()[0];
      if (first) copy(first.text).then(() => { info.textContent = T.copied + (first.title || first.text.slice(0, 30)); setTimeout(close, 500); });
      return;
    }
    if (t && t.classList && t.classList.contains('txt') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); t.closest('.row').click(); return; }
    if (e.key === 'Enter' && e.ctrlKey && t && t.tagName === 'TEXTAREA' && editingId && formCommit) { e.preventDefault(); formCommit(); }
  }

  // bez 'copy' i 'cut': GM_setClipboard sam wywołuje zdarzenie copy i musi je dostać
  ['keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'paste',
   'compositionstart', 'compositionupdate', 'compositionend'].forEach((type) => {
    window.addEventListener(type, (e) => {
      if (!e.composedPath().includes(host)) {
        if (type === 'keydown' && e.isTrusted && isToggle(e)) { e.preventDefault(); e.stopImmediatePropagation(); toggle(); }
        return;
      }
      const t = root.activeElement; // shadow jest zamknięty — cel bierzemy z aktywnego elementu
      if (type === 'keydown') onPanelKeydown(e, t);
      if (type === 'input' && t === search) render();
      e.stopImmediatePropagation();
    }, true);
  });

  // kliknięcia i fokus w panelu nie wychodzą do strony (żeby nie kradła fokusu)
  ['mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'focusin', 'focusout'].forEach((type) => {
    host.addEventListener(type, (e) => e.stopPropagation());
  });

  // klik poza panelem zamyka listę (ale nie w trakcie edycji/importu — żeby nie zgubić wpisanego tekstu)
  document.addEventListener('mousedown', (e) => {
    if (!panel.classList.contains('open') || editingId || importMode) return;
    if (!e.composedPath().includes(host)) close();
  }, true);


  // ukrywanie/pokazywanie pływającego przycisku z menu Tampermonkey
  function applyFab() { fab.classList.toggle('hidden', !GM_getValue(FAB_KEY, true)); }
  GM_registerMenuCommand(T.menuOpen, open);
  GM_registerMenuCommand(T.menuBackup, () => {
    const b = latestBackup();
    if (!b) { alert(T.noBackup); return; }
    copy(b).then(() => alert(T.backupCopied));
  });
  GM_registerMenuCommand(T.menuFab, () => { GM_setValue(FAB_KEY, !GM_getValue(FAB_KEY, true)); applyFab(); });
  applyFab();

  // synchronizacja między kartami: zmiana w innej karcie od razu odświeża tę
  GM_addValueChangeListener(KEY, (name, oldV, newV, remote) => {
    if (!remote) return;
    notes = load();
    if (!panel.classList.contains('open')) return;
    if (editingId || importMode) { // formularz zostaje; zapis i tak jest zablokowany, dopóki dane są zepsute
      if (storageBroken) info.textContent = T.brokenWhileEditing;
      return;
    }
    render();
  });
  GM_addValueChangeListener(FAB_KEY, () => applyFab());

  // przy document-start strony jeszcze nie ma — doczep panel, gdy się pojawi,
  // i doczep ponownie, jeśli strona (np. przy przeładowaniu widoku) go usunie
  function attach() {
    if (host.isConnected || !document.documentElement) return;
    if (document.body || document.readyState !== 'loading') document.documentElement.appendChild(host);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
  setInterval(attach, 2000);
})();
