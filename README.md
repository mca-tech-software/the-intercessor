# The Intercessor (v5)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 5

- **New "Thanks" Button & Gratitude List (with Offline `.docx` Import)**:
  - Tap **Thanks** in the top header bar to open a clean, numbered list (`1.`, `2.`, `3.`, …) of things you are thankful to God for, with **A− / A+** text sizing for easy reading.
  - Tap **Import `.docx` / `.txt`** to import your existing Word document 100% offline—automatically stripping any existing bullet or number prefixes so there are no duplicate numbers.
  - Add new items by typing or **Dictate**, edit, delete, or reorder (`⤒ Top`, `↑`, `↓`, or drag-and-drop). Your Thanks list auto-saves on-device and is included in JSON backups.
- **Critical Fix — Data Loading & Anti-Wipe Safeguard**:
  - Fixed a startup variable-ordering bug in v4 that prevented existing v3 data from loading on upgrade. All existing groups, prayers, additional requests, and answered prayers load cleanly.
  - Added an anti-wipe safeguard so the app will never overwrite existing `localStorage` data if a load error occurs.
- **Manual, Wait-for-Approval Update Flow**:
  - Removed automatic Service Worker activation (`skipWaiting`) on install and switched to cache-first asset serving so new versions wait silently until you choose to update.
  - Tapping **Check for Updates** in Settings displays a banner (**"Version X is available"**) with **Update Now** and **Cancel** buttons and waits for your choice. Tapping **Cancel** leaves your current version running untouched.

### Previous Versions
- **v4**: Reset All Timers in Settings, two-level collapsible Answered Prayers by group, partial list answer delete fix, Neglected Prayers tab with adjustable 14-day clock, and Custom Prayer Ordering (Groups & Priority tab).
- **v3**: Partial List Answer helper for numbered lists, collapsible Answered Prayers tile, dictation auto-capitalization + `"new item"` command, and `README.md`.
- **v2**: One-tap `1. List` button, Enter-key auto-numbering, spoken list commands, auto-pause voice dictation on keyboard edit, and Choose-Your-Folder export.
- **v1**: Initial release with Prayer Groups, live-synced Priority tab, elapsed day counter, independent Additional Requests with Promote to Parent, Answered Prayers log, full-screen Pray Now mode, animated seasonal backgrounds, offline `.xlsx`/`.csv` import, and unencrypted JSON/CSV backups.

---

## GitHub Pages Setup & Updating

### First-Time Install
1. Unzip `The-Intercessor-v5.zip` and upload all root files directly into your GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Deploy from a branch** (`main` / `root`).
3. Visit your GitHub Pages URL on your iPad or phone and tap **Add to Home Screen** (installs as **Intercessor**).

### Updating from an Earlier Version
1. Unzip `The-Intercessor-v5.zip` and upload the files to the root of your repository, replacing the previous files.
2. Wait ~1 minute for GitHub Pages to finish deploying.
3. Open the app, tap **Settings → Check for Updates**. When the update banner appears, tap **Update Now** (or **Cancel** if you prefer to update later). All saved prayers, thanks items, and settings remain intact.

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

---

## Persistent Storage & Backups

- All prayers, groups, custom orders, Thanks items, and settings auto-save immediately to your device (`localStorage`, unencrypted).
- **iPad & Android**: Exporting JSON Backup, CSV, or the Sample Template opens the native **Share Sheet** so you can choose **Save to Files**, **Google Drive**, or **My Files**. (On Android Chrome, JSON backups may share as `.json.txt` to satisfy Chrome's Share allowlist; **Restore JSON Backup** accepts both `.json` and `.json.txt`.)
- **Windows 11 PC**: Exporting opens a native **Save As** folder picker in Chrome/Edge.
