// ==UserScript==
// @name         Easy-copy notes
// @name:pl      Notatki łatwokopiowalne
// @namespace    https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey
// @version      0.4.2
// @description  Notes panel with one-click copy buttons on every page. Alt+Shift+C opens/closes.
// @description:pl Panel z notatkami i przyciskami kopiowania na każdej stronie. Alt+Shift+C otwiera/zamyka.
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

  let notes = load();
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
      added: (n) => 'Added ' + n, badJson: 'This doesn’t look like a notes export (JSON).', savedAs: 'Saved ',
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
      added: (n) => 'Dodano ' + n, badJson: 'To nie wygląda na eksport notatek (JSON).', savedAs: 'Zapisano ',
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

  function load() {
    try {
      const v = GM_getValue(KEY, '[]');
      const arr = typeof v === 'string' ? JSON.parse(v) : v;
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function save() { GM_setValue(KEY, JSON.stringify(notes)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function copy(text) {
    try { GM_setClipboard(text, 'text'); return Promise.resolve(); }
    catch (e) { return navigator.clipboard.writeText(text); }
  }

  // ---------- DOM (shadow, żeby style strony nie mieszały) ----------
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;bottom:0;right:0;';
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
  .row .acts .ib { width:28px; height:28px; font-size:14px; }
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
  <div class="panel">
    <div class="head">
      <input class="search" placeholder="${T.search}">
      <button class="ib add" title="${T.add}">＋</button>
      <button class="ib close" title="${T.close}">✕</button>
    </div>
    <div class="body"></div>
    <div class="foot">
      <span class="info"></span>
      <span>
        <button class="ib save" title="${T.saveFile}">💾</button>
        <button class="ib exp" title="${T.exp}">⇩</button>
        <button class="ib imp" title="${T.imp}">⇧</button>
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

  function render() {
    body.replaceChildren();
    info.textContent = T.count(notes.length);
    if (importMode) return renderImport();
    if (editingId) return renderForm();

    const list = el('div', 'list');
    const items = filtered();
    if (!items.length) {
      list.append(el('div', 'empty', notes.length ? T.noResults : T.empty));
    }
    items.forEach((n, i) => {
      const row = el('div', 'row');
      row.title = T.clickToCopy + '\n' + n.text;
      if (COLORS[n.color]) { row.classList.add('col'); row.style.setProperty('--c', COLORS[n.color][0]); }
      const txt = el('div', 'txt');
      txt.append(el('div', 't', n.title || n.text.split('\n')[0]));
      if (n.title) txt.append(el('div', 'p', n.text.replace(/\s+/g, ' ')));

      const acts = el('div', 'acts');
      const up = el('button', 'ib', '↑'); up.title = T.up;
      const down = el('button', 'ib', '↓'); down.title = T.down;
      const ed = el('button', 'ib', '✎'); ed.title = T.edit;
      const del = el('button', 'ib del', '🗑'); del.title = T.del;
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
    const t = el('input'); t.placeholder = T.name; t.value = n.title;
    const x = el('textarea'); x.placeholder = T.text; x.value = n.text;
    const btns = el('div', 'btns');
    const cancel = el('button', 'ib', '✕'); cancel.title = T.cancel;
    const ok = el('button', 'ib copy', '✔'); ok.title = T.saveNote;
    btns.append(cancel, ok);
    let color = COLORS[n.color] ? n.color : '';
    const colors = el('div', 'colors');
    [''].concat(Object.keys(COLORS)).forEach((key) => {
      const sw = el('button', 'sw' + (key === color ? ' on' : ''), key ? '' : '∅');
      sw.title = key ? COLORS[key][1] : T.noColor;
      if (key) sw.style.setProperty('--c', COLORS[key][0]);
      sw.addEventListener('click', () => {
        color = key;
        colors.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b === sw));
      });
      colors.append(sw);
    });
    form.append(t, x, colors, btns);
    body.append(form);

    const commit = () => {
      if (!x.value.trim()) { x.focus(); return; }
      const wasNew = editingId === 'new';
      if (wasNew) (notes = load()).push({ id: uid(), title: t.value.trim(), text: x.value, color });
      else {
        notes = load(); // świeży stan — mogła się zmienić w innej karcie
        const cur = notes.find(z => z.id === editingId);
        if (cur) Object.assign(cur, { title: t.value.trim(), text: x.value, color });
        else notes.push({ id: editingId, title: t.value.trim(), text: x.value, color });
      }
      save(); editingId = null; render(); search.focus();
      if (wasNew) { const l = root.querySelector('.list'); if (l) l.scrollTop = l.scrollHeight; } // pokaż nową notatkę na dole
    };
    ok.addEventListener('click', commit);
    cancel.addEventListener('click', () => { editingId = null; render(); });
    formCommit = commit;
    (editingId === 'new' ? x : t).focus();
  }

  // dopisuje notatki z JSON (pomija takie, które już są)
  function importJson(textJson) {
    try {
      const arr = JSON.parse(textJson);
      if (!Array.isArray(arr)) throw 0;
      notes = load();
      const have = new Set(notes.map(n => n.title + '\u0000' + n.text));
      let added = 0;
      arr.forEach(a => {
        if (!a || typeof a.text !== 'string') return;
        const k = (a.title || '') + '\u0000' + a.text;
        if (have.has(k)) return;
        notes.push({ id: uid(), title: a.title || '', text: a.text, color: COLORS[a.color] ? a.color : '' }); have.add(k); added++;
      });
      save(); importMode = false; render(); info.textContent = T.added(added);
    } catch (e) { alert(T.badJson); }
  }

  function exportJson() {
    return JSON.stringify(notes.map(({ title, text, color }) => (color ? { title, text, color } : { title, text })), null, 2);
  }

  // zapis do pliku easy-copy-notes-RRRR-MM-DD.json (trafia do folderu Pobrane)
  function saveFile() {
    notes = load();
    const d = new Date(), p2 = (v) => String(v).padStart(2, '0');
    const name = 'easy-copy-notes-' + d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + '.json';
    const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    root.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    info.textContent = T.savedAs + name;
  }

  function renderImport() {
    const form = el('div', 'form');
    const x = el('textarea'); x.placeholder = T.pastePh;
    const btns = el('div', 'btns');
    const file = el('input'); file.type = 'file'; file.accept = '.json,application/json'; file.style.display = 'none';
    const pick = el('button', 'ib', '📂'); pick.title = T.pick;
    const spacer = el('span'); spacer.style.flex = '1';
    const cancel = el('button', 'ib', '✕'); cancel.title = T.cancel;
    const ok = el('button', 'ib copy', '✔'); ok.title = T.doImport;
    btns.append(pick, spacer, cancel, ok, file);
    form.append(x, btns);
    body.append(form);
    pick.addEventListener('click', () => file.click());
    file.addEventListener('change', () => {
      const f = file.files && file.files[0];
      if (f) f.text().then(importJson);
    });
    ok.addEventListener('click', () => importJson(x.value));
    cancel.addEventListener('click', () => { importMode = false; render(); });
    x.focus();
  }

  function open() { attach(); notes = load(); panel.classList.add('open'); render(); body.scrollTop = 0; const l = root.querySelector('.list'); if (l) l.scrollTop = 0; search.focus(); search.select(); }
  function close() { panel.classList.remove('open'); editingId = null; importMode = false; }
  function toggle() { panel.classList.contains('open') ? close() : open(); }

  fab.addEventListener('click', toggle);
  $('.close').addEventListener('click', close);
  $('.add').addEventListener('click', () => { importMode = false; editingId = 'new'; render(); });
  $('.exp').addEventListener('click', (e) => {
    copy(exportJson())
      .then(() => { flash(e.currentTarget || $('.exp')); info.textContent = T.exported; });
  });
  $('.save').addEventListener('click', saveFile);
  $('.imp').addEventListener('click', () => { editingId = null; importMode = true; render(); });
  // --- izolacja od strony ---
  // Niektóre strony (np. ChatGPT) łapią klawisze i wklejanie z całego dokumentu
  // i przerzucają je do swojego pola. Skrypt startuje przed stroną (document-start),
  // więc jego nasłuch na window w fazie capture jest pierwszy: zdarzenia z panelu
  // obsługujemy sami i nie przepuszczamy dalej. Domyślna akcja (wpisanie znaku,
  // wklejenie) dzieje się normalnie, bo nie robimy preventDefault.
  const isToggle = (e) => e.altKey && e.shiftKey && (e.key === 'C' || e.key === 'c' || e.code === 'KeyC');

  function onPanelKeydown(e, t) {
    if (isToggle(e)) { e.preventDefault(); toggle(); return; }
    if (e.key === 'Escape') { close(); return; }
    if (t === search && e.key === 'Enter') {
      const first = filtered()[0];
      if (first) copy(first.text).then(() => { info.textContent = T.copied + (first.title || first.text.slice(0, 30)); setTimeout(close, 500); });
      return;
    }
    if (e.key === 'Enter' && e.ctrlKey && t && t.tagName === 'TEXTAREA' && editingId && formCommit) formCommit();
  }

  // bez 'copy' i 'cut': GM_setClipboard sam wywołuje zdarzenie copy i musi je dostać
  ['keydown', 'keyup', 'keypress', 'beforeinput', 'input', 'paste',
   'compositionstart', 'compositionupdate', 'compositionend'].forEach((type) => {
    window.addEventListener(type, (e) => {
      if (!e.composedPath().includes(host)) {
        if (type === 'keydown' && isToggle(e)) { e.preventDefault(); e.stopImmediatePropagation(); toggle(); }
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
  GM_registerMenuCommand(T.menuFab, () => { GM_setValue(FAB_KEY, !GM_getValue(FAB_KEY, true)); applyFab(); });
  applyFab();

  // synchronizacja między kartami: zmiana w innej karcie od razu odświeża tę
  GM_addValueChangeListener(KEY, (name, oldV, newV, remote) => {
    if (!remote) return;
    notes = load();
    if (panel.classList.contains('open') && !editingId && !importMode) render();
  });
  GM_addValueChangeListener(FAB_KEY, () => applyFab());

  // przy document-start strony jeszcze nie ma — doczep panel, gdy się pojawi,
  // i doczep ponownie, jeśli strona (np. przy przeładowaniu widoku) go usunie
  function attach() { if (!host.isConnected && document.body) document.documentElement.appendChild(host); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
  setInterval(attach, 2000);
})();
