# Easy-copy notes

[![Install](https://img.shields.io/badge/Install-Greasy%20Fork-4da9e8)](https://greasyfork.org/scripts/609099-easy-copy-notes)
[![Greasy Fork version](https://img.shields.io/greasyfork/v/609099?label=Greasy%20Fork)](https://greasyfork.org/scripts/609099-easy-copy-notes)
[![License: MIT](https://img.shields.io/github/license/kozlowska-anna/easy-copy-notes-tampermonkey)](https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey/blob/main/LICENSE)
[![Top language](https://img.shields.io/github/languages/top/kozlowska-anna/easy-copy-notes-tampermonkey)](https://github.com/kozlowska-anna/easy-copy-notes-tampermonkey/blob/main/easy-copy-notes.user.js)
![UI: EN | PL](https://img.shields.io/badge/UI-EN%20%7C%20PL-informational)
[![Tampermonkey userscript](https://img.shields.io/badge/Tampermonkey-userscript-00485B?logo=tampermonkey&logoColor=white)](https://www.tampermonkey.net/)

*English below · [Polska wersja niżej](#polski)*

<p align="center">
  <img src="https://raw.githubusercontent.com/kozlowska-anna/easy-copy-notes-tampermonkey/main/docs/screenshot-light.png?v=2" alt="Easy-copy notes panel in light mode with sample notes" width="49%">
  <img src="https://raw.githubusercontent.com/kozlowska-anna/easy-copy-notes-tampermonkey/main/docs/screenshot-dark.png?v=2" alt="Easy-copy notes panel in dark mode with sample notes" width="49%">
</p>

<p align="center"><sub>Sample notes · light and dark theme · przykładowe notatki · tryb jasny i ciemny</sub></p>

## English

A Tampermonkey userscript that adds a notes panel to every web page — click a note and it's copied to the clipboard.

### Install

With Tampermonkey installed, open the script page on Greasy Fork and click **Install this script**:

https://greasyfork.org/scripts/609099-easy-copy-notes

Tampermonkey will offer to install it. Updates arrive automatically from Greasy Fork (checked about once a day, or right away via *Check for updates* in the Tampermonkey menu). Already installed from GitHub? Nothing to do — the next update switches you to Greasy Fork.

### Usage

| | |
|---|---|
| `Alt+Shift+C` or the round button (bottom right) | open / close the panel |
| click on a note | copy it (the row flashes blue) |
| `Tab` to a note + `Enter` / `Space` | copy it with the keyboard |
| search + `Enter` | copy the first match and close |
| ＋ ✎ ↑ ↓ 🗑 | add, edit, move up, move down, delete |
| 💾 | save all notes to a `.json` file on disk |
| ⇩ | copy all notes as JSON to the clipboard |
| ⇧ | import — from a `.json` file (📂) or pasted JSON |
| `Esc` or click outside | close |

- Notes sync instantly between open tabs.
- The round button can be hidden from the Tampermonkey menu — the shortcut still works.
- Notes can have one of 5 pastel colors — pick it when adding or editing (✎).
- Light and dark theme follow the system setting.
- The interface is in English, or in Polish when the browser language is Polish.

### Where are my notes?

Notes are stored locally in Tampermonkey on each computer — **not** in this repository. To move them to another computer, save them to a file (💾) and import it there (⇧ → 📂). Save a file now and then as a backup: reinstalling Tampermonkey or clearing browser data deletes them.

Do not keep passwords or keys here — this is not a password manager.

🤝 *Built together with Claude.*

---

<a id="polski"></a>

## Polski

Skrypt do Tampermonkeya, który na każdej karcie przeglądarki dodaje panel z notatkami — klikasz notatkę i jest już w schowku.

### Instalacja

W przeglądarce z zainstalowanym Tampermonkeyem otwórz stronę skryptu na Greasy Fork i kliknij **Zainstaluj ten skrypt**:

https://greasyfork.org/pl/scripts/609099-easy-copy-notes

Tampermonkey zaproponuje instalację. Aktualizacje przychodzą same z Greasy Fork (sprawdzane mniej więcej raz na dobę albo od razu przez *Sprawdź aktualizacje* w menu Tampermonkeya). Masz skrypt zainstalowany wcześniej z GitHuba? Nic nie musisz robić — najbliższa aktualizacja przełączy go na Greasy Fork.

### Obsługa

| | |
|---|---|
| `Alt+Shift+C` albo okrągły przycisk (prawy dolny róg) | otwórz / zamknij panel |
| klik w notatkę | kopiuje ją (wiersz błyska na niebiesko) |
| `Tab` do notatki + `Enter` / `Spacja` | kopiuje ją z klawiatury |
| wyszukiwanie + `Enter` | kopiuje pierwszy wynik i zamyka |
| ＋ ✎ ↑ ↓ 🗑 | dodaj, edytuj, przesuń wyżej, przesuń niżej, usuń |
| 💾 | zapisz wszystkie notatki do pliku `.json` na dysku |
| ⇩ | skopiuj wszystkie notatki jako JSON do schowka |
| ⇧ | import — z pliku `.json` (📂) albo wklejony JSON |
| `Esc` albo klik obok | zamknij |

- Notatki synchronizują się od razu między otwartymi kartami.
- Okrągły przycisk można ukryć w menu Tampermonkeya — skrót dalej działa.
- Notatki mogą mieć jeden z 5 pastelowych kolorów — wybierasz go przy dodawaniu lub edycji (✎).
- Jasny i ciemny wygląd zależnie od ustawień systemu.
- Interfejs jest po angielsku, a po polsku, gdy przeglądarka ma ustawiony język polski.

### Gdzie są moje notatki?

Notatki są zapisane lokalnie w Tampermonkeyu na danym komputerze — **nie** w tym repozytorium. Żeby przenieść je na inny komputer, zapisz je do pliku (💾) i zaimportuj tam (⇧ → 📂). Zapisuj czasem plik jako kopię zapasową: reinstalacja Tampermonkeya albo wyczyszczenie danych przeglądarki je kasuje.

Nie trzymaj tu haseł ani kluczy — to nie jest menedżer haseł.

🤝 *Zbudowane razem z Claude.*
