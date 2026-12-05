# SDG Location Manager Free

Version 1.4.0 — Safari / Userscripts for iPhone.

For approved manual-location workflows and authorized testing only. Select a saved location only when physically present. The scripts do not change actual iOS permissions or submit attendance. Sites may reject manual coordinates.

## One-time installation
1. Enable Userscripts in Safari.
2. Install or update [SDG Location Manager](https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.user.js).
3. Install the [SDG Maps Link Resolver](https://raw.githubusercontent.com/NewbieVN/sdg-location-manager/main/SDG.maps.user.js) once, by opening the link in Safari and using the Userscripts installation popup.
4. Allow Userscripts only on the approved site; if not activated yet, add the fragment `#sdg-location-setup` to the site URL and confirm. Reload the approved site.

## Add a place
Copy the share URL for a selected place from Google Maps, enter its name and paste the link. The main script reads explicitly specified coordinates automatically; short links are resolved through the companion content script's GM.xmlHttpRequest. Verify the displayed pin before saving. The save button is disabled until coordinates are available. If the helper is missing or the request fails, a retry control appears. A link without an explicit pin is not treated as a location.

## Privacy and permissions
The companion accepts only Google Maps short-link formats on an explicitly activated origin, strips the query parameters, limits request rate, and returns only a validated Google Maps URL or an error. It does not receive location names, saved entries, credentials or attendance records. The request is sent to Google, not a third-party resolver. The main script retains the existing localStorage schema and previously saved places. The companion requires GM.xmlHttpRequest in content context; the main script remains in page context. Both use a stable update URL. Safari's permissions and the Userscripts update process still apply.

## Status
Syntax validated and release metadata checked. Actual Google redirect handling and isolated-world communication on iPhone require real-device testing. No claim of successful attendance or full system-level GPS changes.
