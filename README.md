# SDG Location Manager Free

Version 1.3.0 — Safari / Userscripts for iPhone.

For approved manual-location workflows and authorized testing only. Select a saved location only when physically present. The script does not change actual iOS permissions or submit attendance. Sites may reject manual coordinates.

## Install
1. Install Userscripts from the App Store and enable it in Safari.
2. Open [SDG.user.js](https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js) in Safari.
3. Open the Userscripts extension popup and accept the install prompt.
4. Allow Userscripts on your approved website only (not all websites). On that site open its URL with the fragment `#sdg-location-setup` and confirm once. Reload the site if necessary.
5. Open the floating SDG Manual button, add a location, verify the coordinates, and select it.

The script declares a general HTTPS match so the private target domain need not be published; it exits on origins that have not been explicitly enabled. Location records and selected state are stored in the site's localStorage, which is accessible to scripts on that same origin. New locations use Google Maps sharing URLs only. Explicit pin coordinates are extracted locally. For short URLs, the script attempts to resolve the redirect directly with Google, which may be blocked by Safari or the site. If that happens, open the link in Safari and paste the full URL containing the pin coordinates. No viewport-center guesses, no third-party resolver, no API key. Existing saved entries remain compatible.

## Updates
The stable installation URL remains unchanged. Releases update both `SDG.user.js` and `SDG.meta.js`. Use the Userscripts update control when needed. Automatic update timing is not guaranteed. Never execute remotely downloaded code via eval. Preserve the storage key and schema compatibility across releases.

## Status
Source syntax checked; real-device Safari behavior, geocoding and acceptance by any specific workplace website are not yet verified.
