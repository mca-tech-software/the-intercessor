# The Intercessor (v7)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 7

- **Popup Scrolling Fix & Background Scroll Lock (All Modals)**:
  - Fixed the v6 popup clipping issue so expanded **+ Additional Info** sections scroll smoothly inside popups (including when the phone or iPad keyboard is open).
  - Locks background page scrolling while any popup is open and smoothly scrolls newly expanded info fields into view.
- **Hybrid Answered Flow for Additional Requests & Child Tiles**:
  - **Additional Requests**: Added individual **Pray Now** and **Answered** buttons. Answered requests log to **Answered Prayers** and move out of your active list (and out of parent Pray Now), with a quiet **Show X answered** toggle at the bottom whenever you want to review them. Deleting an answered record restores the request automatically.
  - **Child Tiles**: Added an **Answered** button beside **Pray Now** supporting either a single numbered-list item or the child's whole prayer. Marking a child's prayer answered logs it to **Answered Prayers** and stamps a green **✓ Answered** banner on their prayer box while keeping their tile, birthdays, spouse, and Their Children intact.
- **Compact "Their Children" Button & Sublist on Child Tiles**:
  - Adds a collapsible **Their Children** button with a live count pill on every Child tile, opening a slim phone-friendly list showing each grandchild's **Name**, optional **Birthday**, and optional **Prayer Note**. Automatically migrates any text entered in v6's "Their Children" field.
- **Consistent Auto-Labeled Birthdays (Parent & Child Additional Info)**:
  - Parent **Additional Info** keeps an editable **Name** (auto-filled from the Prayer Title) and automatically labels birthdays as **`[Name]'s Birthday`** and **`[Spouse's Name]'s Birthday`**.
  - Child **Additional Info** uses the same live auto-labeling for **`[Child's Name]'s Birthday`** and **`[Spouse's Name]'s Birthday`**.
- **Consistent Delete Placement**:
  - Moved **Delete** off the face of **Additional Request** rows, **Child** tiles, and **Their Children** rows into the bottom-left of their respective **Edit** popups (with confirmation), matching **Edit Prayer**.

### Previous Versions
- **v6**: Added collapsible **Additional Info** on parent cards and the **Children** expandable sublist with individual child tiles.
- **v5**: Added the **Thanks** gratitude list button with offline `.docx` / `.txt` import, fixed the v4 data-loading bug with an anti-wipe safeguard, and switched to a manual **Update Now / Cancel** update flow.
- **v4**: Reset All Timers in Settings, two-level collapsible Answered Prayers by group, partial list answer delete fix, Neglected Prayers tab with adjustable 14-day clock, and Custom Prayer Ordering (Groups & Priority tab).
- **v3**: Partial List Answer helper for numbered lists, collapsible Answered Prayers tile, dictation auto-capitalization + `"new item"` command, and `README.md`.
- **v2**: One-tap `1. List` button, Enter-key auto-numbering, spoken list commands, auto-pause voice dictation on keyboard edit, and Choose-Your-Folder export.
- **v1**: Initial release with Prayer Groups, live-synced Priority tab, elapsed day counter, independent Additional Requests with Promote to Parent, Answered Prayers log, full-screen Pray Now mode, animated seasonal backgrounds, offline `.xlsx`/`.csv` import, and unencrypted JSON/CSV backups.

---

## GitHub Pages Setup & Updating

### First-Time Install
1. Unzip `The-Intercessor-v7.zip` and upload all root files directly into your GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Deploy from a branch** (`main` / `root`).
3. Visit your GitHub Pages URL on your iPad or phone and tap **Add to Home Screen** (installs as **Intercessor**).

### Updating from an Earlier Version
1. Unzip `The-Intercessor-v7.zip` and upload the files to the root of your repository, replacing the previous files.
2. Wait ~1 minute for GitHub Pages to finish deploying.
3. Open the app, tap **Settings → Check for Updates**. When the update banner appears, tap **Update Now** (or **Cancel** if you prefer to update later). All saved prayers, children, grandchildren, thanks items, and settings remain intact.

---

## Persistent Storage & Backups

- All prayers, groups, custom orders, Additional Info, Children & Their Children sublists, Thanks items, and settings auto-save immediately to your device (`localStorage`, unencrypted).
- **iPad & Android**: Exporting JSON Backup, CSV, or the Sample Template opens the native **Share Sheet** so you can choose **Save to Files**, **Google Drive**, or **My Files**. (On Android Chrome, JSON backups may share as `.json.txt` to satisfy Chrome's Share allowlist; **Restore JSON Backup** accepts both `.json` and `.json.txt`.)
- **Windows 11 PC**: Exporting opens a native **Save As** folder picker in Chrome/Edge.
