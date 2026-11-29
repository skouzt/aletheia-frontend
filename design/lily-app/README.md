# Lily app design (reference)

Exported from the Claude Design project "Lily app design system"
(`02b9220b-9542-412a-b858-828904e6eaef`) on 2026-11-29, ahead of standalone
Claude Design closing on 2026-12-14.

`Lily App.dc.html` is the source of truth for the v2 redesign: screens, copy,
colours and every animation (19 keyframes). To view it, serve the repo root
over HTTP (e.g. `python3 -m http.server` from the app root, then open
/design/lily-app/Lily%20App.dc.html) — `support.js` is its runtime and fetches
React and Babel from unpkg, so it needs internet access. The two
GIFs it uses are the app's own `assets/images/Brain.gif` and `Helping.gif`
(verified byte-identical), so they are referenced, not duplicated.

Its data is mock (insights, summary days, billing history). The app wires each
of those to the real backend; don't copy the mock values.
