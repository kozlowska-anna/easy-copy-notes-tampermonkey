# Easy-copy notes — notatki łatwokopiowalne

*English below · [Polska wersja niżej](#polski)*

## English

A Tampermonkey userscript that adds a notes panel with one-click copy buttons to every web page.

### Install

Open this link in a browser with Tampermonkey installed:

https://raw.githubusercontent.com/kozlowska-anna/easy-copy-notes-tampermonkey/main/easy-copy-notes.user.js

Tampermonkey will offer to install it. Updates arrive automatically (checked about once a day, or right away via *Check for updates* in the Tampermonkey menu).

### Usage

| | |
|---|---|
| `Alt+Shift+C` or the 📋 button | open / close the panel |
| ⧉ or click on a row | copy the note |
| search + `Enter` | copy the first match and close |
| ＋ ✎ ↑ 🗑 | add, edit, move up, delete |
| ⇩ / ⇧ | export / import (JSON) |
| `Esc` or click outside | close |

- Notes sync instantly between open tabs.
- The 📋 button can be hidden from the Tampermonkey menu — the shortcut still works.
- Light and dark theme follow the system setting.

### Where are my notes?

Notes are stored locally in Tampermonkey on each computer — **not** in this repository. To move them to another computer, use export (⇩) and import (⇧). Export now and then as a backup: reinstalling Tampermonkey or clearing browser data deletes them.

Do not keep passwords or keys here — this is not a password manager.

### Upgrading from 0.1.x (old name „Notatki łatwokopiowalne”)

Version 0.2.0 has a new name, so Tampermonkey installs it as a separate script and the old one stops updating. To keep your notes: in the old script click ⇩ (export), install the new one from the link above, click ⇧ (import) and paste, then remove the old script in Tampermonkey.

---

<a id="polski"></a>

## Polski

Skrypt do Tampermonkeya, który na każdej stronie dodaje panel z notatkami i przyciskami kopiowania jednym kliknięciem.

### Instalacja

Otwórz ten link w przeglądarce z zainstalowanym Tampermonkeyem:

https://raw.githubusercontent.com/kozlowska-anna/easy-copy-notes-tampermonkey/main/easy-copy-notes.user.js

Tampermonkey zaproponuje instalację. Aktualizacje przychodzą same (sprawdzane mniej więcej raz na dobę albo od razu przez *Sprawdź aktualizacje* w menu Tampermonkeya).

### Obsługa

| | |
|---|---|
| `Alt+Shift+C` albo przycisk 📋 | otwórz / zamknij panel |
| ⧉ lub klik w wiersz | kopiuj notatkę |
| wyszukiwanie + `Enter` | kopiuje pierwszy wynik i zamyka |
| ＋ ✎ ↑ 🗑 | dodaj, edytuj, przesuń wyżej, usuń |
| ⇩ / ⇧ | eksport / import (JSON) |
| `Esc` albo klik obok | zamknij |

- Notatki synchronizują się od razu między otwartymi kartami.
- Przycisk 📋 można ukryć w menu Tampermonkeya — skrót dalej działa.
- Jasny i ciemny wygląd zależnie od ustawień systemu.

### Gdzie są moje notatki?

Notatki są zapisane lokalnie w Tampermonkeyu na danym komputerze — **nie** w tym repozytorium. Do przeniesienia na inny komputer służy eksport (⇩) i import (⇧). Rób czasem eksport jako kopię zapasową: reinstalacja Tampermonkeya albo wyczyszczenie danych przeglądarki je kasuje.

Nie trzymaj tu haseł ani kluczy — to nie jest menedżer haseł.

### Przejście z wersji 0.1.x (stara nazwa „Notatki łatwokopiowalne”)

Wersja 0.2.0 ma nową nazwę, więc Tampermonkey instaluje ją jako osobny skrypt, a stary przestaje się aktualizować. Żeby zachować notatki: w starym skrypcie kliknij ⇩ (eksport), zainstaluj nowy z linku wyżej, kliknij ⇧ (import) i wklej, a potem usuń stary skrypt w Tampermonkeyu.
