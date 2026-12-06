# Changelog

## 2.1.0
- Compact draggable launcher with persisted position.
- Local CSV/TSV import, UTF-8 template, preview with map links, duplicate detection and validated merge without changing selected location or activation state.
- Original location core, storage key and per-origin activation unchanged.
- Syntax and 19 automated checks passed; physical Safari testing pending.

## 2.0.0
- Add accent-insensitive search, favorites and recent selection ordering.
- Add read-only permission display, explicit paste-link control and selected-place Maps link.
- Add duplicate-coordinate warning and validated merge-only JSON backup/restore.
- Add update link; retain existing script identity, location storage schema and original location engine without changes.
- JavaScript syntax and 17 automated data/UI-reference checks passed; physical iPhone acceptance testing pending.

## 1.5.0
- Replace short-link resolver dependency with explicit SDG Maps shortcut launch and paste-result controls.
- Preserve existing storage key, location schema and location handling.
- No background clipboard reading; manual paste fallback.
- Syntax checked, device integration pending.

## 1.4.0
- Automatically parse a Google Maps link after pasting; save is disabled until coordinates are available.
- Added SDG Maps Link Resolver v1.0.0, a separately installable companion using GM.xmlHttpRequest in content context for short URLs.
- Retry and install guidance on error; retain existing saved locations and storage keys.
- Both scripts have stable GitHub update URLs. Syntax checked; real-device redirect and event bridge validation pending.

## 1.3.0
- Google Maps links are the sole input for new locations; removed address geocoding and coordinate entry fields.
- Extract explicit coordinates; reject ambiguous viewport centers and non-Maps links.
- Short links: best-effort resolution with full-link fallback when browser restrictions apply.
- Existing saved entries retained; syntax and parser unit checks passed, real iPhone validation pending.

## 1.2.0
- Stable GitHub installation and update URLs.
- Per-origin explicit activation; no private domain in public source.
- Retains v1.1 saved location data and features (up to 50 entries).
- Syntax checked; iPhone and site acceptance pending.
