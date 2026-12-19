# The Intercessor (v4)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 4

- **Reset All Timers (in Settings)**: One-tap button (with confirmation) to restart both the **Elapsed Day Counter** and the **Neglected Prayer Clock** from today on all active prayers—without deleting any prayers, groups, additional requests, original Created dates, or answered records.
- **Two-Level Collapsible "Answered Prayers" Section**: Expanding the **Answered Prayers** tile on the Groups screen shows Group tiles displaying only each group's title and its **`X Answered`** count. Tapping a group tile opens all of that group's individual dated answered prayer tiles (newest first) with a back button and **View Original Prayer →** links.
- **Bug Fix — Deleting Partial List Answers Unmarks the Line**: Deleting a logged answered prayer for a numbered list item automatically removes the `✓` checkmark and strikethrough from that line in the prayer text (including items previously marked in v3), restoring it as an active item on the card and in **Pray Now**.
- **Neglected Prayers Tab & Adjustable Two-Week Clock**:
  - Active prayers not prayed for in **14 days** (adjustable in Settings) automatically appear in the new **Neglected** tab with a live count badge and days-since-prayed label.
  - Tapping **Done** after **Pray Now** automatically logs today as **Last Prayed** and resets the countdown; each active prayer card also includes a quick **Prayed** button.
  - Existing active prayers upgraded from v3 start their 14-day clock from the upgrade date.
- **Custom Prayer Ordering (Groups & Priority Tab)**:
  - Compact **Reorder** mode on each Group and on the **Priority** tab with one-tap **Top (`⤒`)**, **Up (`↑`)**, **Down (`↓`)**, and desktop drag-and-drop (`⋮⋮`).
  - Sort Mode dropdown per Group (**Newest First**, **Custom Order**, or **A–Z by Title**). Custom order saves automatically and is included in JSON backups.

### Previous Versions
- **v3**: Partial List Answer helper for numbered lists, collapsible Answered Prayers tile, dictation auto-capitalization + `"new item"` command, and `README.md`.
- **v2**: One-tap `1. List` button, Enter-key auto-numbering, spoken list commands, auto-pause voice dictation on keyboard edit, and Choose-Your-Folder export (native Share Sheet on iPad/Android, Save As dialog on Windows 11).
- **v1**: Initial release with Prayer Groups, live-synced Priority tab, elapsed day counter, independent Additional Requests with Promote to Parent, Answered Prayers log, full-screen Pray Now mode with A−/A+ text sizing, animated seasonal backgrounds, offline `.xlsx`/`.csv` import, and unencrypted JSON/CSV backups.

---

## GitHub Pages Setup & Updating

### First-Time Install
1. Unzip `The-Intercessor-v4.zip` and upload all root files directly into your GitHub repository.
2. In GitHub, open **Settings → Pages** and set **Deploy from a branch** (`main` / `root`).
3. Visit your GitHub Pages URL on your iPad or phone and tap **Add to Home Screen** (installs as **Intercessor**).

### Updating from an Earlier Version
1. Unzip `The-Intercessor-v4.zip` and upload the files to the root of your repository, replacing the previous files.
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

## Persistent Storage & Backups

- All prayers, groups, custom orders, and settings auto-save immediately to your device (`localStorage`, unencrypted).
- **iPad & Android**: Exporting JSON Backup, CSV, or the Sample Template opens the native **Share Sheet** so you can choose **Save to Files**, **Google Drive**, or **My Files**. (On Android Chrome, JSON backups may share as `.json.txt` to satisfy Chrome's Share allowlist; **Restore JSON Backup** accepts both `.json` and `.json.txt`.)
- **Windows 11 PC**: Exporting opens a native **Save As** folder picker in Chrome/Edge.
