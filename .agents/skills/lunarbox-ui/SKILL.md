---
name: lunarbox-ui
description: >-
  Build, review, polish, or debug UI, CSS, layout, motion, accessibility, and
  responsive views in LunarBox (vanilla HTML/CSS/JS, WeChat WebView, phone and
  desktop). Use for any change touching index.html, edit.html, css/*.css,
  js/*.js UI rendering, or data/lang.js.
---

# LunarBox UI Engineering Rules

## 1. Stack, Theme Contract & WeChat WebView Compatibility

- **Zero framework, no build step**: Use vanilla HTML, CSS, and JavaScript
  loaded in order by `index.html`. Do not introduce React, Tailwind, shadcn, or
  bundlers.
- **Protect the `edit.html` theme parser (`edit/source.js`)**: `parseCss()`
  sequentially indexes every `:root… { --name: #hex; }` declaration (`red0`,
  `red1`, `red2`). Never remove existing theme variables, add new `#hex`
  variables to `:root`, or reorder the 3 `:root` blocks without updating
  `edit/source.js`.
- **Target floor: iOS 15.4+ & WeChat WebView**:
  - Do not use CSS `light-dark()` (use `@media (prefers-color-scheme: dark)` and
    `:root[data-theme='dark']`).
  - Avoid regex lookbehind `(?<=…)` and `Object.hasOwn` (documented in
    `js/lang.js`); keep in mind existing `.at()`, `structuredClone`, `<dialog>`,
    and `:has()` require iOS 15.4+, while `overflow-x: clip` requires Safari
    16.0+ (do not swap it for `overflow-x: hidden`, which breaks sticky).
  - Add a preceding `vh` fallback line whenever using `dvh` / `svh`.
  - Provide graceful fallbacks when `navigator.share`, clipboard, service
    worker, or speech APIs are unavailable (especially iOS WeChat WebView).
- **Safe areas, status bar & WeChat gestures**:
  - Keep `#sbar` >= `12px` on iOS (`@supports (-webkit-touch-callout: none)`) and
    **never** add `pointer-events: none` (Safari loses solid status-bar tint).
  - Add `var(--rx)` to the `bottom` of bottom-pinned elements and use
    `viewEnd()` instead of `innerHeight` so the `#rx` reaction bar never covers
    controls (note: template-time heuristics before `rx.sync()` like `liSmall`
    and `pkSmall` intentionally use `inRoom()` offsets).
  - Keep `-webkit-touch-callout: default` and `-webkit-user-drag: auto` on
    `.qrs img` so WeChat users can long-press QR codes, and keep
    `touch-action: pan-y` on `.thw`.

## 2. Visual Clarity & Layout

- **Never rely on color alone**: Pair color cues with clear text labels or names
  so everything is intuitive at a glance.
- **Zero overlap & clean readability**: Markers, tokens, badges, and houses must
  never cover shop names, tile labels, or buttons. Draw houses inside their
  owned tile and show the floor count. Dice must show the result on the top face
  with no black edges or seams.
- **No 3D tilt on maps**: Do not use `rotateX` or `perspective` on board/map
  views—browsers rasterize small bitmaps and scale them up, blurring text. (The
  home candy-box lid `lid-flip` in `css/motion.css` is the intentional
  exception.)
- **Stable backgrounds**: Use fixed `px` heights on `body` gradient layers (not
  percentage heights) so switching to taller tabs does not shift brightness.
- **Namespace component styles**: Prefix new component classes to avoid global
  collisions (e.g., generic `.gh` or global `[aria-pressed]` outlines—keep
  `:focus-visible` outlines for keyboard users).
- **Responsive breakpoints**: Mobile-first and clean across `320`, `360`, `390`,
  `720`, `1000`, and `1440 px` with no horizontal scrolling. Desktop two-column
  layout starts at `1000 px`.

## 3. Motion & Typography

- **General motion in `css/motion.css` / `js/motion.js`**: Put general page and
  component animations in `css/motion.css` and `js/motion.js` inside
  `@media (prefers-reduced-motion: no-preference)`. Per `docs/INTERFACE.md`, board,
  dice, and egg animations stay in their existing places in `css/style.css` and
  must still respect `prefers-reduced-motion: reduce` (watch specificity—e.g.
  `.pc.pw:not(.go2)`).
- **Prefer GPU-friendly properties**: Prefer `transform` and `opacity` (existing
  `css/motion.css` selectively uses `clip-path`, `background`,
  `stroke-dashoffset`, and `border-width` where needed). Do not cover names or
  buttons with pop-ups beside animated numbers. When changing dice/cup paths,
  keep timing aligned with `throwPlan` so sound stays in sync.
- **Subsetted self-hosted fonts**: `LB Kai` (LXGW WenKai TC 1,544-char subset)
  and `LB Serif` live in `fonts/`. Verify glyph coverage for prominent new
  copy; rare characters fall back to system fonts. If replacing a font file,
  rename it because `_headers` caches fonts long-term.

## 4. Language, Security & Content

- **Regional copy & i18n**: Use written Traditional Chinese with HK/Macau terms
  (e.g. `舖位`, `起樓`, `派利是`). Every new or changed Cantonese UI string must
  have a Mandarin counterpart in `data/lang.js`—split keys around `${…}` or
  HTML tags, and use `Lang.t()` for non-DOM strings (`npm test -- lang` checks
  for missing entries). Keep `data/*.js` pure data for `edit.html`.
- **Safety & originality**: Escape all user-entered text (names, notes, eggs)
  with `E()`. Never include personal data, secrets, real-money payment flows, or
  third-party Monopoly names/assets.

## 5. Verification & PR Wrap-up

1. Run `git pull` before starting work (the owner commits directly to `main` via
   `edit.html`).
2. Format modified files with `npm run format` (`printWidth: 140`,
   `singleQuote: true`).
3. Run targeted Playwright tests over HTTP (never `file://`), e.g.:
   `npm test -- lang gaps align phone desktop` (plus affected game tests). Tests
   set `localStorage['lunarbox-nointro']='1'` to bypass the intro overlay.
4. Verify keyboard navigation, `prefers-reduced-motion`, contrast, and zero
   horizontal overflow at `320 / 360 / 390 / 720 / 1000 / 1440 px`.
5. Add a concise entry at the top of `docs/CHANGELOG.md` (archive oldest dates
   to `docs/CHANGELOG-OLD.md` once past ~200 lines). Add a player-facing
   Cantonese entry to `data/updates.js` only for visible changes.
6. Explicitly note anything not tested on real iPhone, Android, or WeChat
   WebView.
7. Use **English commit messages** (Traditional Chinese for docs/UI). For
   feature or larger changes, open a branch and PR against `main` (`main`
   auto-deploys; `Workers Builds` preview checks are expected to fail on
   non-`main` branches—see `docs/DEPLOY.md`). Small docs/copy fixes may go
   directly to `main`.
