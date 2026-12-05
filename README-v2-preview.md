# SDG 2.0 Preview

Standalone saved-map-reference manager, not a replacement for SDG 1.5.0 and not an attendance integration. Does not override Geolocation or Permissions API. The ON/OFF reference marker only affects the preview UI. Use any manual attendance location only through the approved site workflow.

Includes existing Google Maps parser and SDG Maps shortcut import, map preview, sorting selected place first, read-only browser permission display, JSON backup and restore, 50-place limit and coordinate validation. Per-origin opt-in uses #sdg-location-v2-setup. Preview uses separate localStorage keys and copies existing location references on initial load without changing v1 data. Do not publish personal backup JSON to GitHub. To test native location behavior independently, disable the old script during a test session.

Checks performed: JavaScript parse; eight validation tests for selected ID, inactive restore, canonical URL, duplicate IDs, latitude range, count limit, empty names. Browser URL parser tests could not run in the connector runtime because the URL global was absent. Safari UI, clipboard, shortcut launch, migration on actual iPhone and permissions display have not been verified. No claims about production attendance acceptance. Main branch remains v1.5.0.
