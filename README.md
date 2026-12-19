# The Intercessor (v3)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 3

- **Partial List Answer Helper**: When a prayer contains a numbered list (`1.`, `2.`, `3.`, etc.), the **Log Answered Prayer** popup lets you pick either the **Whole Prayer** or an individual numbered item. Picking one item auto-fills the answer title, keeps the parent prayer active (with its elapsed day counter and Priority status intact), and optionally marks that line with a subtle checkmark/strikethrough on the card while hiding it in **Pray Now** mode (with a one-tap toggle to show/hide answered lines).
- **Collapsible "Answered Prayers" Tile**: A dedicated collapsible tile on the **Groups** view collects every logged answered prayer across all groups into individual dated tiles, each with a **View Original Prayer →** button that jumps straight back to the parent prayer.
- **Dictation Auto-Capitalization & `"new item"` Command**: Automatically capitalizes the first spoken letter in an empty box, after saying **"new line"**, or after starting a numbered item (`1. `, `2. `, etc.). Adds **"new item"** alongside **"next item"** and **"next number"**.
- **Included `README.md`**: Added documentation for GitHub Pages deployment, updates, spreadsheet imports, and backups.

### Previous Versions
- **v2**: Added one-tap `1. List` button, Enter-key auto-numbering, spoken list commands, auto-pause voice dictation on keyboard edit, and Choose-Your-Folder export (native Share Sheet on iPad/Android, Save As dialog on Windows 11).
- **v1**: Initial release with Prayer Groups, live-synced Priority tab, elapsed day counter (with global and per-prayer hide toggles), independent Additional Requests with Promote to Parent, Answered Prayers log, full-screen Pray Now mode with A−/A+ text sizing, animated seasonal backgrounds, offline `.xlsx`/`.csv` import, and unencrypted JSON/CSV backups.

---

## GitHub Pages Setup & Updating

### First-Time Install
1. Unzip `The-Intercessor-v3.zip` and upload all root files directly into your GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Deploy from a branch** (`main` / `root`).
3. Visit your GitHub Pages URL on your iPad or phone and tap **Add to Home Screen** (installs as **Intercessor**).

### Updating from an Earlier Version
1. Unzip `The-Intercessor-v3.zip` and upload the files to the root of your repository, replacing the previous files.
2. Wait ~1 minute for GitHub Pages to finish deploying.
3. Open the app, tap the **Settings** gear icon, and tap **Check for Updates** (or tap **Update Now** on the in-app banner). All saved prayers and settings remain intact in local storage.

---

## Excel (`.xlsx`) & `.csv` Spreadsheet Import

Put these column headings in **Row 1** (column order and capitalization do not matter):

| Column Heading | Required? | Format & Notes |
| :--- | :--- | :--- |
| **Group** | Optional | Group name (e.g., `Family`, `Church`). In multi-sheet `.xlsx` files, sheet tab names are used as Groups if this column is blank or omitted. |
| **Title** | Recommended | Short title for the prayer request. |
| **Date Created** | Optional | Excel date, `YYYY-MM-DD`, or `M/D/YYYY`. Defaults to today if blank. |
| **Prayer Request** | Recommended | Full text of the prayer request. |
| **Priority** | Optional | `Yes`, `Y`, `True`, `1`, `High`, or `*` to star for the Priority tab. |
| **Additional Requests** | Optional | Separate multiple follow-up items with `|`, `;`, or line breaks (`Alt+Enter`). |
| **Answered Title** | Optional | Title of the answered prayer (filling in any Answered column marks the prayer Answered). |
| **Date Answered** | Optional | Excel date, `YYYY-MM-DD`, or `M/D/YYYY`. |
| **Answer Explanation** | Optional | Details on how the prayer was answered. |

You can also tap **Download Sample Template (.csv)** in Settings for a ready-to-edit example.

---

## Voice Dictation & Numbered List Tips

- Tap **`1. List`** next to **Dictate** to insert `1. ` (or the next number in sequence).
- Press **Enter/Return** on a numbered line to continue to the next number automatically; press **Enter** on a blank numbered line to exit the list.
- While using the **Dictate** button, say **"new line"** for a line break, or **"new item"**, **"next item"**, or **"next number"** to start the next numbered item with automatic capitalization.
- Typing or editing with the keyboard automatically pauses dictation so your corrections are never overwritten—tap **Dictate** again to resume cleanly.

---

## Persistent Storage & Backups

- All prayers, groups, and settings auto-save immediately to your device (`localStorage`, unencrypted).
- **iPad & Android**: Exporting JSON Backup, CSV, or the Sample Template opens the native **Share Sheet** so you can choose **Save to Files**, **Google Drive**, or **My Files**. (On Android Chrome, JSON backups may share as `.json.txt` to satisfy Chrome's Share allowlist; **Restore JSON Backup** accepts both `.json` and `.json.txt`.)
- **Windows 11 PC**: Exporting opens a native **Save As** folder picker in Chrome/Edge.
