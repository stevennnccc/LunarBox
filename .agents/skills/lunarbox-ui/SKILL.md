---
name: lunarbox-ui
description: >-
  Build, review, polish, or debug UI, CSS, layout, motion, accessibility, and
  responsive views in LunarBox (vanilla HTML/CSS/JS, WeChat WebView, phone and
  desktop). Use for any change touching index.html, edit.html, css/*.css,
  js/*.js UI rendering, or data/lang.js.
---

# LunarBox UI Engineering Rules

## 1. Stack & WeChat WebView Compatibility

- **Zero framework, no build step**: Use vanilla HTML, CSS, and JavaScript
  loaded in order by `index.html`. Do not introduce React, Tailwind, shadcn, or
  bundlers.
- **Keep theme variables intact**: `edit.html` commits color edits directly to
  `css/style.css` (`:root` variables). Never overwrite or remove existing theme
  variables when editing styles.
- **Avoid unsupported modern APIs**: Do not use CSS `light-dark()` (use
  `@media (prefers-color-scheme: dark)` and `:root[data-theme='dark']`) or JS
  `Object.hasOwn`. Always provide graceful fallbacks when `navigator.share`,
  clipboard, service worker, or speech APIs are unavailable (especially iOS
  WeChat WebView).
- **Respect fixed overlays & safe areas**: Account for `--sbar`
  (`env(safe-area-inset-top, 0px)`) on top-pinned elements. Add `var(--rx)` to
  the `bottom` of bottom-pinned elements and use `viewEnd()` instead of
  `innerHeight` so the `#rx` reaction bar never covers controls.

## 2. Visual Clarity & Layout

- **Never rely on color alone**: Pair color cues with clear text labels or names
  so everything is intuitive at a glance.
- **Zero overlap & clean readability**: Markers, tokens, badges, and houses must
  never cover shop names, tile labels, or buttons. Draw houses inside their
  owned tile and show the floor count. Dice must show the result on the top face
  with no black edges or seams.
- **No 3D tilt on maps**: Do not use `rotateX` or `perspective` on board/map
  views—browsers rasterize small bitmaps and scale them up, blurring text.
- **Stable backgrounds**: Use fixed `px` heights on `body` gradient layers (not
  percentage heights) so switching to taller tabs does not shift brightness.
- **Namespace component styles**: Prefix new component classes to avoid global
  collisions (e.g., generic `.gh` or global `[aria-pressed]` outlines—keep
  `:focus-visible` outlines for keyboard users).
- **Responsive breakpoints**: Mobile-first and clean across `360`, `390`, `720`,
  `1000`, and `1440 px` with no horizontal scrolling. Desktop two-column layout
  starts at `1000 px`.

## 3. Motion & Typography

- **Centralize animations**: Put UI transitions and animations strictly in
  `css/motion.css` and `js/motion.js` inside
  `@media (prefers-reduced-motion: no-preference)`.
- **GPU-friendly 2D only**: Animate only `transform` and `opacity`. Do not cover
  names or buttons with pop-ups beside animated numbers. When changing dice/cup
  paths, keep timing aligned with `throwPlan` so sound stays in sync.
- **Subsetted self-hosted fonts**: `LB Kai` (LXGW WenKai TC 1,544-char subset)
  and `LB Serif` live in `fonts/`. Rare characters fall back to system fonts. If
  replacing a font file, rename it because `_headers` caches fonts long-term.

## 4. Language, Security & Content

- **Regional copy & i18n**: Use written Traditional Chinese with HK/Macau terms
  (e.g. `舖位`, `起樓`, `派利是`). Every new or changed Cantonese UI string must
  have a Mandarin counterpart in `data/lang.js` (`npm test -- lang` checks for
  missing entries). Keep `data/*.js` pure data for `edit.html`.
- **Safety & originality**: Escape all user-entered text (names, notes, eggs)
  with `E()`. Never include personal data, secrets, real-money payment flows, or
  third-party Monopoly names/assets.

## 5. Verification & PR Wrap-up

1. Format modified files with `npm run format` (`printWidth: 140`,
   `singleQuote: true`).
2. Run targeted Playwright tests over HTTP (never `file://`), e.g.:
   `npm test -- lang gaps align phone desktop` (plus affected game tests). Tests
   set `localStorage['lunarbox-nointro']='1'` to bypass the intro overlay.
3. Verify keyboard navigation, `prefers-reduced-motion`, contrast, and zero
   horizontal overflow at `360 / 390 / 720 / 1000 / 1440 px`.
4. Add a concise entry at the top of `docs/CHANGELOG.md` (date, what, why, how
   verified). Add a player-facing Cantonese entry to `data/updates.js` only for
   visible changes (skip docs/skills/internal cleanups).
5. Explicitly note anything not tested on real iPhone, Android, or WeChat
   WebView.
6. Commit on a feature branch and open a PR against `main` (`main` auto-deploys).
