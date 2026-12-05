# SDG Location Manager Free

Version 1.5.0 — Safari / Userscripts for iPhone.

For approved manual-location workflows and authorized testing only. Select a saved location only when physically present. The script does not change actual iOS permissions or submit attendance. Sites may reject manual coordinates.

## One-time installation
Install Userscripts in Safari, then install or update [SDG Location Manager](https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js). Allow Userscripts only on the approved site. Existing activation and saved locations are retained. The old SDG Maps Link Resolver companion is no longer required and can be disabled.

## Map link conversion on iPhone
Create or retain a shortcut named exactly SDG Maps with these actions: Get Clipboard; Expand URL; Get Latitude from Expanded URL; Get Longitude from Expanded URL; Text containing a Google Maps URL with both coordinate variables; Copy Text to Clipboard. This conversion workflow was manually tested on the user's device. The new interface launches the existing shortcut through Apple's URL scheme on explicit user interaction.

Copy a Google Maps link, paste it into the editor and name the location. Explicit-coordinate links are parsed locally. For other links use the shortcut button, return to Safari and tap Paste result, allowing the iOS clipboard prompt if necessary. If clipboard reading is unavailable, paste the converted URL manually. Inspect the pin on Maps before saving. Clipboard is read only after a user taps Paste result; no background clipboard polling or automatic submission. No third-party resolver or API fees.

## Updates
Use Userscripts' update control; if it does not detect a new version, open the pinned release script in Safari and install over the existing file. The storage key and schema are unchanged. Saved locations are stored in the approved origin's localStorage, accessible to scripts on that origin. No personal locations or workplace domains are included in this repository.

## Status
JavaScript syntax checked. Shortcut conversion confirmed separately on iPhone; the new launch and clipboard buttons have not yet been tested on the device. The site's actual recorded coordinates require administrator verification; the script makes no guarantee of acceptance.
