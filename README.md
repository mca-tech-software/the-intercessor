# The Intercessor (v6)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 6

- **Collapsible "Additional Info" on Parent Prayer Cards**:
  - Keeps **Prayer Title** at the top of every card and adds an **Additional Info** button (collapsed by default) to store optional **Name**, **Birthday**, **Spouse's Name**, and **Spouse's Birthday**.
  - Only filled-in fields are shown when expanded, with a one-tap **Edit Info** button right inside so you can add or update details anytime later.
  - Also available via a collapsible **+ Additional Info** toggle inside the Add / Edit Prayer form. Birthdays are year-optional (e.g., `Mar 12` or `3/12/1980`).
- **New "Children" Button & Expandable Sublist on Parent Prayer Tiles**:
  - Adds a **Children** button with a live count pill on every parent prayer card.
  - Each child appears as its own sub-tile showing **Child's Name**, a **Prayer Request** box (styled like the parent's, with **`1. List`** and **`Dictate`** support), quick **Pray Now**, **Edit**, and **Delete** buttons, plus its own collapsible **Additional Info** section for **Child's Birthday**, **Spouse's Name**, **Spouse's Birthday**, and **Their Children** (grandchildren).
- **Full Persistence & Backups**: All Additional Info fields and Children sublists auto-save to device storage, carry over into JSON Backup & Restore, and load existing v5 data cleanly.

### Previous Versions
- **v5**: Added the **Thanks** gratitude list button with offline `.docx` / `.txt` import, fixed the v4 data-loading bug with an anti-wipe safeguard, and switched to a manual **Update Now / Cancel** update flow.
- **v4**: Reset All Timers in Settings, two-level collapsible Answered Prayers by group, partial list answer delete fix, Neglected Prayers tab with adjustable 14-day clock, and Custom Prayer Ordering (Groups & Priority tab).
- **v3**: Partial List Answer helper for numbered lists, collapsible Answered Prayers tile, dictation auto-capitalization + `"new item"` command, and `README.md`.
- **v2**: One-tap `1. List` button, Enter-key auto-numbering, spoken list commands, auto-pause voice dictation on keyboard edit, and Choose-Your-Folder export.
- **v1**: Initial release with Prayer Groups, live-synced Priority tab, elapsed day counter, independent Additional Requests with Promote to Parent, Answered Prayers log, full-screen Pray Now mode, animated seasonal backgrounds, offline `.xlsx`/`.csv` import, and unencrypted JSON/CSV backups.

---

## GitHub Pages Setup & Updating

### First-Time Install
1. Unzip `The-Intercessor-v6.zip` and upload all root files directly into your GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Deploy from a branch** (`main` / `root`).
3. Visit your GitHub Pages URL on your iPad or phone and tap **Add to Home Screen** (installs as **Intercessor**).

### Updating from an Earlier Version
1. Unzip `The-Intercessor-v6.zip` and upload the files to the root of your repository, replacing the previous files.
2. Wait ~1 minute for GitHub Pages to finish deploying.
3. Open the app, tap **Settings → Check for Updates**. When the update banner appears, tap **Update Now** (or **Cancel** if you prefer to update later). All saved prayers, thanks items, and settings remain intact.

---

## Persistent Storage & Backups

- All prayers, groups, custom orders, Additional Info, Children sublists, Thanks items, and settings auto-save immediately to your device (`localStorage`, unencrypted).
- **iPad & Android**: Exporting JSON Backup, CSV, or the Sample Template opens the native **Share Sheet** so you can choose **Save to Files**, **Google Drive**, or **My Files**. (On Android Chrome, JSON backups may share as `.json.txt` to satisfy Chrome's Share allowlist; **Restore JSON Backup** accepts both `.json` and `.json.txt`.)
- **Windows 11 PC**: Exporting opens a native **Save As** folder picker in Chrome/Edge.
