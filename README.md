# SDG Location Manager Free

Version 2.1.0 — Safari / Userscripts for iPhone.

For approved manual-location workflows and authorized testing only. Select a saved location only when physically present. The script does not change actual iOS permissions or submit attendance. Sites may reject manual coordinates.

## One-time installation
Install Userscripts in Safari, then install or update [SDG Location Manager](https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js). Allow Userscripts only on the approved site. Existing activation and saved locations are retained. The old SDG Maps Link Resolver companion is no longer required and can be disabled.

## Map link conversion on iPhone
Create or retain a shortcut named exactly SDG Maps with these actions: Get Clipboard; Expand URL; Get Latitude from Expanded URL; Get Longitude from Expanded URL; Text containing a Google Maps URL with both coordinate variables; Copy Text to Clipboard. This conversion workflow was manually tested on the user's device. The new interface launches the existing shortcut through Apple's URL scheme on explicit user interaction.

Copy a Google Maps link, paste it into the editor and name the location. Explicit-coordinate links are parsed locally. For other links use the shortcut button, return to Safari and tap Paste result, allowing the iOS clipboard prompt if necessary. If clipboard reading is unavailable, paste the converted URL manually. Inspect the pin on Maps before saving. Clipboard is read only after a user taps Paste link or Paste result; no background clipboard polling or automatic submission. No third-party resolver or API fees.

## Updates
Use Userscripts' update control; if it does not detect a new version, open the pinned release script in Safari and install over the existing file. The existing location storage key and schema are unchanged. A separate local key stores UI favorites and recent selections. Saved locations are stored in the approved origin's localStorage, accessible to scripts on that origin. No personal locations or workplace domains are included in this repository.

## New in 2.0.0
- Search Vietnamese names with or without diacritics; star favorites; sort selected item first, then favorites, then recent selections.
- Read-only browser geolocation permission status; unknown when unavailable. No permission or location-engine changes.
- Explicit paste-link button, existing SDG Maps shortcut workflow, duplicate-coordinate warning and map link for selected item.
- JSON backup and merge-only restore. Existing records are not overwritten; duplicate IDs/coordinates are skipped; invalid backups or an over-limit merge are rejected. Restore does not select or activate a location. Backups contain private location references; store them privately.
- Update link in the panel; retain existing userscript identity and update URLs. The location engine and original Maps parser are unchanged byte-for-byte from 1.5.0.

## Status
JavaScript syntax and 17 automated checks passed in the development runtime (Vietnamese search, sorting, backup validation and merge, and UI ID consistency). Browser UI, permission display, clipboard, backup persistence and updating on the physical iPhone remain unverified. Shortcut conversion was previously confirmed separately on iPhone. The site's recorded data requires administrator verification; the script makes no guarantee of acceptance.

## New in 2.1.0
- Compact launcher defaults to the left edge near mid-screen. Drag to an unobstructed position; position is retained locally. No page controls are modified. Verify placement on each screen.
- Import a UTF-8 CSV/TSV file from the Files picker, with three columns Name, Latitude, Longitude (Vietnamese headers also accepted). A blank template can be downloaded from the panel. Use decimal points in comma-separated files; semicolon/tab separators also support decimal commas. Preview each entry and check its map pin before confirmation. Duplicate coordinates are skipped. Invalid rows or a total above 50 reject the import. Existing locations and selection are preserved; import does not activate or select a location. Files are processed locally by the browser.
- Existing HTTPS per-origin opt-in is unchanged, including previously authorized origins. No private workplace domain is hard-coded into the public repository.
- JavaScript syntax and 19 automated parser/merge/UI-reference checks passed. Core location code is unchanged from 2.0.0. Physical iPhone drag, file picker, template download, storage and site integration are unverified.
