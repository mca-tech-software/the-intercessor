# The Intercessor (v14)

An offline-first personal prayer journal Progressive Web App (PWA) designed for GitHub Pages, iPad, Android, and Windows 11.

## What's New in Version 14

- **Crash-Proof Startup & Update Guard**: Wrapped all modal/control event bindings with safe null-checks (`onId`) and isolated startup steps in `init()`, so a cached HTML/JS mismatch during a PWA update can never crash startup, blank out your groups/prayers, or lock out **Settings** and **Check for Updates**.
- **Includes Everything from v13**: One-tap **Jump to Prayer (X) ▾** pill pull-down inside the top Group header tile, centered Group title alignment, and `?v=14` asset versioning.

### Previous Versions
- **v13**: One-tap prayer pill pull-down in top Group header tile and centered Group title alignment.
- **v11**: Discreet `↑` back-to-top arrow in the top-right corner of every prayer card (next to the Priority star) and Thanks list item.
- **v10**: Full 3-level Additional Requests (Parent → Child → Their Children), full prayer controls on Their Children, Quick-Add Their Children inside Add/Edit Child, and synchronized Answered History.
- **v9**: Universal top-bar Dictate on all data-entry popups with tap-to-target field highlighting.
