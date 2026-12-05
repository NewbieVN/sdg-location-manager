# Changelog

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
