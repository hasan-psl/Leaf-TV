# Leaf-TV — Visual Design Language, Component Spec & Android Porting Guide

> **Purpose of this document**: This is the canonical visual design and component behavior specification for **Leaf-TV**, aligned with the current React + WebGL2 Web Edition ([`hasan-psl/Leaf-TV`](https://github.com/hasan-psl/Leaf-TV)). Drop this file at the root of the **Leaf-TV Android Edition** repository and instruct an AI or engineer to mirror every visual element, optical glass treatment, animation physics, telemetry pattern, and theme rule in Jetpack Compose / Android Views (+ Media3/ExoPlayer, AGSL `RuntimeShader`, and RenderEffect blur).

---

## 1. Evolution Summary (Previous Draft vs. Current Leaf-TV)

The previous `Design.md` described an early Android prototype (bottom capsule dock, 3-tab swipe pager, vector tree canvas, and ESPN ticker). **Leaf-TV** has since evolved into the **Botanical Liquid Glass Streaming Edition** with the following updated architecture and design elements:

| Area | Previous Draft | Current Leaf-TV Design System |
|---|---|---|
| **Primary Accent & Theme** | Nocturnal `#0D0F17` + `#4CAF50` only | Dual **Dark** (`#0b0d14` + Mint `#98ff98`) & **Light** (`#f5f7fa` + Forest `#228b22`) with `System / Dark / Light` switching + **Eco Mode** |
| **Ambient Backdrop** | Canvas-drawn tree & roots | Full-bleed blurred nature photo (`blur(2px) brightness(0.85)`) + vignette scrim + pure-CSS falling leaves (`BackgroundSystem`) |
| **Header & Branding** | Minimal topbar / static title | Frosted top navbar with **interactive `ParticleText`** wordmark + isolated monospace **`NavClock`** + search pill + theme & options buttons |
| **Navigation & Channel Browser** | 3-page swipe pager + bottom capsule dock | Frosted **`GlassSurface`** sidebar with **`GooeyNav`** (WebGL2 metaball droplet pills for Filter, Categories, & Channels) + magnetic **`FluidGlass`** refraction lens |
| **Video Player Overlay** | Scrubber + 3 basic buttons | **`Liquid-Glass-Player`** (`VideoControls`): refractive glass play/±10s bubbles, `Elapsed <seekbar> Buffered` timeline, vertical glass volume slider, cog settings (`Quality`, `Subtitle`, `Playback Speed`), `2.5s` auto-hide |
| **Telemetry & Track Pickers** | Static 3-badge strip + bottom sheets | **`NowPlayingBar`** with clickable `RES`, `Video/Audio` codec stack, & `LANG` pills opening animated **`<CardNav />`** modal cards |
| **Settings & Playlists** | Separate Settings swipe page | Right-hand GSAP **`StaggeredMenu`** drawer with multi-layer wipe, `01–06` numbered controls, `5–60s` Minimum Buffer, and Multi-Format Playlist Manager |
| **Developer Credit** | Footer text | Interactive footer trigger opening lazy-loaded 3D holographic **`<Lanyard />`** developer badge (`DevLanyardModal`) |

---

## 2. Reference Repositories & Source Links

An AI porting these components to Android should inspect the exact implementations and shaders at these links:

### Leaf-TV Web Edition (Primary Reference)
- **Repository Root:** `https://github.com/hasan-psl/Leaf-TV`
- **Theme Tokens & Eco Mode:** [`src/styles/theme.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/theme.css) & [`src/core/theme.js`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/core/theme.js)
- **Ambient Background & Falling Leaves:** [`src/core/background.js`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/core/background.js) & [`src/styles/background.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/background.css)
- **Main Shell, Layout & Liquid-Glass Player Styles:** [`src/App.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/App.jsx) & [`src/styles/index.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/index.css)
- **Panel, Telemetry Bar & Lanyard Styles:** [`src/styles/panels.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/panels.css)
- **Core UI Components:**
  - `StaggeredMenu`: [`src/components/StaggeredMenu.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/StaggeredMenu.jsx) & [`StaggeredMenu.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/StaggeredMenu.css)
  - `ParticleText`: [`src/components/ParticleText.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ParticleText.jsx) & [`ParticleText.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ParticleText.css)
  - `NavClock`: [`src/components/NavClock.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/NavClock.jsx)
  - `GooeyNav`: [`src/components/GooeyNav.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GooeyNav.jsx) & [`GooeyNav.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GooeyNav.css)
  - `FluidGlass`: [`src/components/FluidGlass.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/FluidGlass.jsx) & [`FluidGlass.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/FluidGlass.css)
  - `GlassSurface`: [`src/components/GlassSurface.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GlassSurface.jsx) & [`GlassSurface.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GlassSurface.css)
  - `Liquid-Glass-Player` (`VideoControls`): [`src/components/VideoControls.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/VideoControls.jsx)
  - `NowPlayingBar`: [`src/components/NowPlayingBar.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/NowPlayingBar.jsx)
  - `ChannelListPanel` & `ChannelLogo`: [`src/components/ChannelListPanel.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ChannelListPanel.jsx) & [`ChannelLogo.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ChannelLogo.jsx)
  - `CardNav`: [`src/components/CardNav.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/CardNav.jsx) & [`CardNav.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/CardNav.css)
  - `Lanyard` & `DevLanyardModal`: [`src/components/Lanyard.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/Lanyard.jsx), [`DevLanyardModal.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/DevLanyardModal.jsx), & [`src/utils/devCardArt.js`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/utils/devCardArt.js)

### Upstream Design Inspirations
- **React Bits (GlassSurface, GooeyNav, FluidGlass, ParticleText, CardNav, StaggeredMenu, Lanyard):** `https://reactbits.dev/` (`https://reactbits.dev/llms.txt`)
- **Liquid Glass UI Video Player (`VideoControls` reference):** `https://github.com/b4-behroz/Liquid-Glass-UI-Video-Player`

---

## 3. Core Design Philosophy: "Botanical Liquid Glass"

1. **Translucent Optical Layers over Living Nature**
   - Foreground panels float as tinted, blurred, edge-lit acrylic glass above a continuous full-bleed nature backdrop (`bg.jpg` / `https://i.imgur.com/lHvqpbZ.jpeg`), gradient vignette, and slowly drifting leaf silhouettes.
2. **Physical Fluidity & Tactile Motion**
   - Interactions use spring physics (no rigid linear fades): metaball liquid droplets bridging selected tabs (`GooeyNav`), a refractive pill lens chasing hover/focus (`FluidGlass`), a particle-assembled brand logo (`ParticleText`), staggered curtain wipes (`StaggeredMenu`), and rising cards (`CardNav`).
3. **Media-First Restraint**
   - During active video playback, player controls melt away after `2.5s` of inactivity so the `16:9` stage sits clean and unobstructed. Telemetry remains compact beneath the player and expands on demand.
4. **Eco Mode First-Class Performance Parity**
   - Every GPU-heavy blur, refraction shader, particle glow, and ambient animation must have a clean **Eco Mode** fallback replacing blurs/shaders with crisp high-contrast solid surfaces without breaking layout or legibility.

---

## 4. Color System & Theme Tokens

Leaf-TV supports three theme modes: **`system`** (auto-follows OS dark/light), **`dark`**, and **`light`**, plus **`ecoMode`** (`data-eco-mode="true"`).

### 4.1 Core Palette Tokens

| Token | Dark Theme (Default) | Light Theme | Usage |
|---|---|---|---|
| `--theme-bg` | `#0b0d14` | `#f5f7fa` | Root slate / daylight base |
| `--theme-text` | `#e1e1e6` | `#1a1d24` | Primary headings, body text, icons |
| `--theme-accent` | `#98ff98` (Mint) | `#228b22` (Forest Green) | Active highlights, telemetry values, clock time, CTA accents |
| `--theme-accent-hover` | `#b0ffb0` | `#2ea32e` | Hover / focus glow & elevated borders |
| `--glass-bg` | `rgba(255, 255, 255, 0.03)` | `rgba(255, 255, 255, 0.50)` | Base glass containers |
| `--glass-border` | `rgba(255, 255, 255, 0.08)` | `rgba(255, 255, 255, 0.60)` | `1dp` perimeter hairline |
| `--glass-shadow` | `0 8px 32px rgba(0, 0, 0, 0.30)` | `0 8px 32px rgba(31, 38, 135, 0.10)` | Soft ambient elevation |
| `--glass-blur` / `--glass-saturate` | `blur(24px) saturate(150%)` | `blur(24px) saturate(150%)` | Backdrop glass filter (`none` in Eco Mode) |
| Panel Overlay Tint (`.panel-glass-surface`) | `rgba(13, 15, 23, 0.42)` | `rgba(255, 255, 255, 0.46)` | Sidebar & Now Playing frosted tint |

### 4.2 Semantic Status & Component Accents
- **Live Indicator & Favorites Crimson:** `#ff2d55` (pulsing dot + shadow `rgba(255, 45, 85, 0.75)`, `.status-pill.live` text `#ff5c7c` on `rgba(255, 45, 85, 0.16)` with `rgba(255, 45, 85, 0.42)` border).
  - *Favorite Bar Shift:* When the active channel is favorited, the Now Playing bar shifts to `rgba(56, 16, 22, 0.55)` (Dark) or `rgba(255, 45, 85, 0.14)` (Light) with an inset `#ff2d55` border.
- **Live Catch-Up Badge:** Text `#ff8585`, fill `rgba(255, 59, 48, 0.28)`, border `rgba(255, 77, 77, 0.45)`.
- **Codec / Capability Warning Toast:** Text `#ffe3a8`, fill `rgba(24, 16, 12, 0.84)`, border `rgba(255, 196, 86, 0.42)`, `blur(10px)`.
- **Gooey Droplet Palette:** Dark `['#98ff98', '#64d6a2', '#b0ffb0']` (`#0b0d14` active pill ink) | Light `['#228b22', '#2ea32e', '#64d6a2']` (`#ffffff` active pill ink).
- **Eco Mode Solid Fallbacks:** Dark `rgba(18, 20, 28, 0.98)` | Light `rgba(245, 247, 250, 0.98)`.
- **Motion Timing:** Standard transition `--anim-speed: 200ms`, `--anim-ease: cubic-bezier(0.25, 0.8, 0.25, 1)` (`0s` in Eco Mode).

---

## 5. Typography & Spatial Hierarchy

- **Primary Sans-Serif:** `Inter`, fallback to system sans (`Roboto` on Android).
- **Technical Monospace:** `JetBrains Mono` / `Fira Code` / monospace (`tabular-nums`) for `NavClock`, channel counts, elapsed/buffered timers, telemetry values, short codecs, and `StaggeredMenu` item numbers (`01`–`06`).

| Role | Size | Weight | Style / Color |
|---|---|---|---|
| Wordmark (`ParticleText`) | `~24sp` (`1.5rem`, `128×40dp` desktop / `104×34dp` compact) | `800` ExtraBold | `currentColor` transitioning to `accentColor` on particle motion |
| Clock Time (`NavClock`) | `15sp` (`0.95rem`) | `700` Bold monospace | `+0.05em` tracking, `--theme-accent`, `"HH : MM : SS AM"` |
| Clock Date (`NavClock`) | `11sp` (`0.7rem`) | `500` Medium monospace | Uppercase, `70%` opacity, `"DD-MM-YYYY - WEEKDAY"` |
| Panel Title (`Channels`) | `17sp` (`1.05rem`) | `700` Bold | `-0.01em` tracking, `--theme-text` |
| Now Playing Channel Title | `16sp` (`1rem`) | `700` Bold | `--theme-text`, single-line ellipsis on horizontal bar |
| Telemetry Pill Label (`RES`, `FPS`, `BITRATE`, `LANG`) | `9–10sp` (`0.58rem`) | `700` Bold, ALL CAPS | `+0.08em` tracking, `65%` opacity |
| Telemetry Pill Value | `12sp` (`0.75rem`) | `700` Bold monospace | `--theme-accent` |
| Stacked Codec Line (`Video:` / `Audio:`) | `10sp` (`0.64rem`) | Key `600` (`65%`) / Value `700` monospace | `--theme-accent` value (`avc1`, `h264`, `hevc`, `aac`, `m4a`) |
| Drawer Section Heading (`StaggeredMenu`) | `20–23sp` (`1.25–1.45rem`) | `700` Bold, ALL CAPS | `-0.02em` tracking with `01`–`06` monospace index |

---

## 6. Design Element Specifications & Android Porting Blueprint

Below is every signature design element in the current Leaf-TV project, with exact parameters from the web source and how to implement the same experience natively on Android.

### 6.1 `BackgroundSystem` — Ambient Nature & Falling Leaves
* **Web Source:** [`background.js`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/core/background.js), [`background.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/background.css)
* **Visual Behavior:**
  1. Full-bleed nature wallpaper scaled `1.04x` with `blur(2px) brightness(0.85)` (in Light mode, softened via translucent white radial/linear overlay; on mobile `<768px`, skips blur to `brightness(0.84)`).
  2. Gradient scrim: radial vignette + top/bottom dark gradient (`50% → 20% → 65%` black in Dark; `35% → 10% → 40%` white in Light).
  3. **Falling Leaves:** `18` leaves on tablet/desktop (`8` on phone screens) in mint/forest/amber tints (`rgba(152,255,152,0.6)` to `rgba(220,160,60,0.35)`). Teardrop (`border-radius: 0% 100% 0% 100%`) and rounded-leaf variants drift downward (`10–20s`) with horizontal sway (`3–6s` alternating pendulum) and spin (`180°–540°`). Disabled completely by `Eco Mode` or user toggle (`Falling Leaves`).
* **Android Mapping:**
  - Root `Box(Modifier.fillMaxSize())` behind `Scaffold`/safe-area insets: `AsyncImage` (`ContentScale.Crop`, subtle `RenderEffect` blur `2.dp` on API 31+), gradient `Canvas`/Brush overlay, and a lifecycle-aware Compose `Canvas` particle loop rendering `8–18` bezier leaf paths using `rememberInfiniteTransition` or `withFrameMillis` (halted automatically when `ecoMode || !bgAnimEnabled` or app is backgrounded).

### 6.2 `ParticleText` — Interactive Wordmark
* **Web Source:** [`ParticleText.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ParticleText.jsx), [`ParticleText.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/ParticleText.css)
* **Visual Behavior:**
  - Samples glyph pixels of `"Leaf-TV"` into circular particles (`particleSize: 1.65`, `density: 2`, `scatter: 42`, `gatherDuration: 1200ms`, `stagger: 260ms`).
  - Particles fly in and lock onto the letterforms, shifting smoothly from `--theme-text` toward `--theme-accent` (`highlightMode: 'motion'`) with soft glow when moving; tapping triggers a radial spring scatter burst (`clickBurst: true`, `burstStrength: 0.6`). Disabled in Eco Mode (burst off, repel/glow off).
* **Android Mapping:**
  - Offscreen `Bitmap`/`Paint` text rasterization at initialization to extract `(targetX, targetY)` particle points (sampled every `2–3px`), animated on a Compose `Canvas` during the `1.2s` gather intro and tap-burst spring simulation (stopping the frame loop as soon as particles settle at rest so idle CPU is `0%`).

### 6.3 `NavClock` — Isolated Monospace Clock
* **Web Source:** [`NavClock.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/NavClock.jsx), [`index.css#L222-L244`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/index.css#L222-L244)
* **Visual Behavior:**
  - Centered in desktop/tablet topbar (hidden on narrow portrait phones). Stacked layout: accented bold monospace time (`07 : 15 : 42 PM` with spaced colons) over uppercase 70%-opacity date (`09-12-2026 - WEDNESDAY`).
  - Isolated state so 1-second ticks never recompose sibling channel lists or shaders.
* **Android Mapping:**
  - Dedicated `@Composable fun NavClock(accentColor, textColor)` with its own internal `produceState` / `LaunchedEffect` 1000ms ticker so recomposition is strictly scoped to those two `Text` nodes.

### 6.4 `GlassSurface` — Frosted & Chromatic-Edge Container
* **Web Source:** [`GlassSurface.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GlassSurface.jsx), [`GlassSurface.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GlassSurface.css)
* **Visual Behavior:**
  - Rounded frosted panel (`borderRadius: 22` on sidebar, `20` on Now Playing bar) combining `blur(10px)` + `saturation: 1.2`, subtle dark/light glass tint, bright inner top-left rim sheen, and optional subtle RGB edge refraction (`redOffset: 0, greenOffset: 8, blueOffset: 16`) on capable desktops (automatically disabled on touch/Eco Mode).
* **Android Mapping:**
  - Reusable `@Composable fun GlassSurface(...)` clipped to `RoundedCornerShape(cornerRadius)`:
    - API 33+: optional AGSL `RuntimeShader` backdrop refraction + `RenderEffect.createBlurEffect` or `Haze`-style blur.
    - Universal fallback / Eco Mode: layered translucent acrylic fill (`alpha 0.42–0.50` normal, `0.98` Eco) + diagonal white rim stroke (`1.dp`) + top-lip specular highlight + soft radial accent corner glow.

### 6.5 `GooeyNav` & `FluidGlass` — Channel Browser Physics
* **Web Source:** [`GooeyNav.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/GooeyNav.jsx), [`FluidGlass.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/FluidGlass.jsx), [`ChannelListPanel.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/ChannelListPanel.jsx)
* **Visual Behavior:**
  - **Used in three places inside `ChannelListPanel`:**
    1. *Filter Bar:* Equal-width 2-column segmented `GooeyNav` (`All` / `Favorites (N)`).
    2. *Category Bar:* Horizontal wrapping (desktop) / horizontal scrollable (mobile) `GooeyNav` (`All (N)`, `<Category> (N)`).
    3. *Channel Rows:* List of channel items (`28dp` `ChannelLogo` badge + 2-line title + category tag + `♥`/`♡` favorite chip). Active row sits inside a spring-animated `GooeyNav` accent pill (`omega: 26`, `wobble: 0.4`, emitting `6–10` merging metaball droplets on switch; `0` particles in Eco Mode).
  - **`FluidGlass` Lens:** On pointer/hover-capable devices (and non-Eco), a translucent tinted 3D pill lens (`refraction: 1.15`, `dispersion: 0.5`, `reflection: 1.25`, `frost: 0.2`) glides magnetically behind whichever channel or category pill the user hovers/focuses.
* **Android Mapping:**
  - **`GooeyNav`:** Custom Compose layout + `Canvas` (or AGSL metaball shader) tracking active tab bounds (`Rect`) with damped spring (`stiffness ≈ 650, dampingRatio ≈ 0.52`), spawning `6–8` colored circular droplets along an arc between the old tab and new tab when switching (set particle count to `0` in Eco Mode).
  - **`FluidGlass`:** On Android TV (D-pad focus) or touch drag/press in lists, render a spring-interpolated translucent focus/selection lens (`pill` shape) behind the focused/pressed row with specular top highlight + chromatic accent rim.

### 6.6 `Liquid-Glass-Player` (`VideoControls`)
* **Web Source:** [`VideoControls.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/VideoControls.jsx), [`index.css#L321-L1063`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/index.css#L321-L1063), upstream [`b4-behroz/Liquid-Glass-UI-Video-Player`](https://github.com/b4-behroz/Liquid-Glass-UI-Video-Player)
* **Visual Behavior & Exact Anatomy:**
  1. **Liquid Glass Pill Recipe (`.lg-wrapper`):** Stacked `.lg-effect` (`blur(6px)` + SVG fractal turbulence displacement), `.lg-constant` (`saturate(2)`), `.lg-shine` (crisp `1px` top-left `0.55` / bottom-right `0.45` inset white bevel), and crisp white icons with soft drop shadow. Scale pops `1.0 → 1.1` on interaction.
  2. **Auto-Hide Lifecycle:** Fades in on touch/tap/move and auto-hides after **`2500ms`** while playing (`opacity: 0` + `visibility: hidden` after `220ms` fade so zero blur passes run during playback). Stays visible when paused or when Settings flyout is open.
  3. **Center Control Trio:** Centered `86dp` (`56dp` compact) Play/Pause glass bubble flanked by `50dp` (`36dp` compact) **-10s** and **+10s** circular seek bubbles (`36dp` / `20dp` gap), swapped cleanly with a white circular buffering spinner when buffering.
  4. **Bottom Dock:**
     - **Full-Width Scrubber:** `8dp` white-on-translucent (`rgba(255,255,255,0.24)`) capsule track expanding to `10dp` with draggable thumb and floating timestamp preview pill above finger/cursor.
     - **Left Controls:** Monospace **`Elapsed / Buffered`** glass pill (e.g., `04:12 / 04:28` representing `Elapsed <seekbar> Buffered` relative to stream start, hiding raw huge MPEG-TS/DASH epoch offsets) + red-tinted **`● LIVE`** catch-up button when >6s behind the live edge + vertical expandable Liquid Glass **Volume/Mute** pill (`40×136dp`).
     - **Right Controls Capsule:** Single glass pill housing **PiP**, **Settings Cog** (rotates `90°` when active), and **Fullscreen**.
  5. **Cog Settings Flyout Panel (`.lg-settings-panel`):** Rounded dark frosted glass card (`14dp` radius, `blur(14px) saturate(160%)`, `rgba(8,10,16,0.62)`) anchored above the cog with three glass dropdown/picker rows:
     - **Quality:** `Auto` + sorted stream resolutions.
     - **Subtitle:** Disabled / grayed-out (`None`, 45% opacity) when the stream serves no captions; otherwise `Off` + formatted track list (renders DASH TTML / HLS WebVTT / native cues onto `.lg-subtitle-layer`).
     - **Playback Speed:** `0.5×`, `Normal` (`1`), `1.5×`, `2×`.
  6. **Audio-Only / Codec Warning Toast:** Dismissible amber-glass pill (`#ffe3a8` text, top-center) shown if audio plays without decodable video.
* **Android Mapping:**
  - Host `PlayerView` (`useController = false`) inside a `16:9` (or fullscreen landscape) `Box`, overlaid with a Compose `LiquidGlassControls` composable matching the exact bubble sizes, vertical volume/brightness gesture or slider pill, `Elapsed / Buffered` Media3 timeline mapping, and Settings bottom-sheet/popover with `Quality`, `Subtitle` (grayed when `TrackGroup` has no text tracks), and `Playback Speed`.

### 6.7 `NowPlayingBar` & `<CardNav />` Inspectors
* **Web Source:** [`NowPlayingBar.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/NowPlayingBar.jsx), [`CardNav.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/CardNav.jsx), [`CardNav.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/CardNav.css), [`panels.css#L871-L1170`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/styles/panels.css#L871-L1170)
* **Visual Behavior:**
  - **Now Playing Horizontal Bar:** Sits directly beneath the player inside a `GlassSurface`.
    - *Left:* `42dp` channel logo well, pulsing `#ff2d55` dot + `● LIVE` badge, `"NOW PLAYING"` eyebrow, accented category pill, bold channel title, and favorite `♥`/`♡` button (which turns the entire bar crimson-tinted when favorited).
    - *Right Telemetry Row (scrollable horizontally on phones):*
      1. **`RES ▾`** (Clickable) → displays active resolution (e.g. `1920×1080`).
      2. **`FPS`** → live/stream frame rate.
      3. **`BITRATE`** → active video bitrate (`kbps`).
      4. **Stacked Codec Pill** (Clickable) → smaller two-line top-bottom stack: `Video: avc1` (or `h264` / `hevc` / `vp9` / `av1`) over `Audio: aac` (or `m4a` / `ec3` / `opus`).
      5. **`LANG ▾`** (Clickable) → resolves ISO codes (`en` → `English`, `pt` → `Portuguese`, fallback `Default Track`).
  - **`<CardNav />` Expandable Modal Overlay:** Centered frosted glass bar (`backdrop-filter: blur(20px) saturate(1.6)`, `18dp` radius) that springs open (`bounce: 0.35`, `stagger: 0.12`, cards rising into place):
    - **Resolution Card:** Single card listing `Auto (Adaptive)` + selectable resolutions with active checkmark/badge.
    - **Audio Tracks Card:** Single card listing scrollable localized languages.
    - **Video & Audio Telemetry (2 Cards side-by-side on desktop, stacked on mobile):**
      - *Video Card:* Full codec MIME/string, Resolution, Decoder (`HW`, `HW+`, or `SW`), DRM Status (`Active` / `Not Active`), FPS (Live), Bitrate, Unplayed Buffer (`s`, refreshing live every `500ms` while open).
      - *Audio Card:* Full audio codec, Language, Decoder, DRM Status, Bitrate, Channels, Sample Rate, Unplayed Buffer.
* **Android Mapping:**
  - On tap of `RES`, `Video/Audio`, or `LANG` pills in `NowPlayingBar`, open a centered dimmed frosted modal card (or animated expanding `CardNav` container with spring overshoot and staggered `AnimatedVisibility` rise cards) mirroring the exact 1-card and 2-card telemetry layouts (mapping Media3 `DecoderCounters` / `MediaCodecInfo.isHardwareAccelerated` cleanly to `HW`/`HW+`/`SW`!).

### 6.8 `StaggeredMenu` — Options & Playlist Management Drawer
* **Web Source:** [`StaggeredMenu.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/StaggeredMenu.jsx), [`StaggeredMenu.css`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/StaggeredMenu.css), [`App.jsx#L859-L1072`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/App.jsx#L859-L1072)
* **Visual Behavior:**
  - Full-height slide-over drawer from the right (`clamp(290px, 32vw, 390px)` desktop, `100%` width on narrow mobile), preceded by **2 staggered accent/slate curtain pre-layers** (`rgba(152,255,152,0.28)` + `#13221a` in Dark; `rgba(34,139,34,0.22)` + `#d8f3dc` in Light) wiping across before the `blur(22px)` panel lands.
  - Controls animate upward with staggered rotate/opacity (`01` to `06` monospace numbers):
    - `01` **AUDIO TRACK** dropdown
    - `02` **VIDEO QUALITY** dropdown
    - `03` **MINIMUM BUFFER** numeric stepper/input (`5` to `60` **Seconds**, default `15`)
    - `04` **AMBIENT LEAVES** switch row (`🍃 Falling Leaves — ON/OFF`)
    - `05` **ECO MODE** switch row (`Low Performance Mode — ON/OFF`)
    - `06` **PLAYLIST** section:
      - `Online vendor playlist` toggle (`ON/OFF`)
      - `Load your own playlist` picker button (`Choose` `.m3u` / `.m3u8` / `.json` / `.xml`) + status line (`No playlist loaded`, `Unsupported playlist`, or `<filename> loaded with N channels`). **Both the picker control and status text visually gray out (`opacity ~0.42`) and disable when Online vendor playlist is active.**
  - Bottom footer inside drawer: **Links** (`GitHub — Hasan Imroz`).
* **Android Mapping:**
  - Custom animated right-edge overlay (`AnimatedVisibility` + 2 staggered tinted backdrop sheets sliding slightly ahead of the main blurred sheet + staggered per-item entrance). Use Android Storage Access Framework (`ActivityResultContracts.OpenDocument`) for `.m3u`/`.m3u8`/`.json`/`.xml` import, graying out the local picker + status readout whenever Online Playlist is toggled ON.

### 6.9 `DevLanyardModal` (`<Lanyard />`) — 3D Holographic Developer Badge
* **Web Source:** [`Lanyard.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/Lanyard.jsx), [`DevLanyardModal.jsx`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/components/DevLanyardModal.jsx), [`devCardArt.js`](https://github.com/hasan-psl/Leaf-TV/blob/main/src/utils/devCardArt.js)
* **Visual Behavior:**
  - Triggered by the subtle accented footer link (`"Curious about the dev?"`).
  - Full-screen blurred dimmed stage (`#060a10` overlay) hosting a draggable/interactive portrait card (`#0d121d` dark slate, holographic clearcoat sheen, silver metal clip, custom Leaf emblem + Hasan Imroz developer details, 4-joint strap physics). Tapping outside or pressing Back/Esc closes with a 260ms pop-out.
* **Android Mapping:**
  - Full-screen dimmed dialog hosting an interactive tilt/spring-pendulum card (drag gesture driving 3D `rotationX`/`rotationY` + holographic rainbow `Brush.linearGradient` shimmer overlay via Compose `graphicsLayer` + accelerometer/drag physics, or Filament/OpenGL ES).

---

## 7. Responsive Layout & Navigation Shell

### Desktop / Tablet Landscape (`> 768px`)
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ [Logo + ParticleText]      [NavClock]      [Search] [Theme] [Options ✕] │ ← Frosted Header
├───────────────────┬─────────────────────────────────────────────────────┤
│ GlassSurface      │ 16:9 Player Stage + Liquid-Glass-Player Overlay     │
│ [All | Favorites] │ (Auto-hides controls after 2.5s; Subtitle & Toast)  │
│ [Categories]      │                                                     │
│ [GooeyNav +       ├─────────────────────────────────────────────────────┤
│  FluidGlass List] │ NowPlayingBar (Logo, Title, ♥, RES | FPS | KBPS |   │
│                   │                Codec Stack | LANG → opens CardNav)  │
└───────────────────┴─────────────────────────────────────────────────────┘
  Footer: "Curious about the dev?" → opens DevLanyardModal (<Lanyard />)
  Right Overlay: StaggeredMenu (Options + Playlist Manager)
```

### Mobile Portrait (`≤ 768px`) & Short Landscape (`≤ 960×540`)
- **Portrait Mobile:** Header wraps search onto row 2 (`16sp` text size, hides `NavClock`); **16:9 Video Player + Now Playing bar** sit pinned at the top, and the **Channel Browser (`GlassSurface`) fills all remaining space inline below** (no extra drawer step needed in portrait). Respect edge-to-edge `WindowInsets` (`statusBars`, `navigationBars`, `displayCutout`).
- **Short Phone Landscape:** Header stays single-row with a hamburger trigger (`☰`) opening the **Channel Browser as a slide-in left drawer** over a dimmed scrim while the video fills height edge-to-edge.

---

## 8. Android Porting Checklist (For AI Implementation)

When building the **Leaf-TV Android Edition** from this specification:

1. **Set Up Dual + Eco Theme Tokens:** Implement `Dark`, `Light`, `System`, and `EcoMode` states using exact hex values from Section 4 (`#0b0d14`/`#98ff98` Dark, `#f5f7fa`/`#228b22` Light, `#ff2d55` Live/Favs) and solid high-contrast fallbacks when `ecoMode = true`.
2. **Match Component Parity:** Implement Android equivalents of **`BackgroundSystem`** (ambient backdrop + falling leaves), **`ParticleText`** (interactive title), **`NavClock`** (isolated ticker), **`GlassSurface`** (blurred frosted cards), **`GooeyNav`** (droplet pill navigation), **`FluidGlass`** (refractive hover/focus lens), **`Liquid-Glass-Player`** (Play/±10s glass bubbles, `Elapsed <seekbar> Buffered`, vertical volume/brightness slider, cog flyout with Quality / disabled-aware Subtitle / Speed), **`NowPlayingBar` + `CardNav`** (interactive Resolution, Language, and 2-card Video/Audio live telemetry), **`StaggeredMenu`** (curtain-wipe Options + Multi-Format `.m3u`/`.json`/`.xml` Playlist Manager + `5–60s` min buffer), and **`DevLanyardModal`** (interactive holographic badge).
3. **Preserve Smooth Low-End Performance:** Halt background leaf animations, blur passes (`RenderEffect`/AGSL), droplet particles, and telemetry polling ticks (`500ms` only while telemetry modal is open) when Eco Mode is enabled or overlays are auto-hidden.
4. **Adapt Platform Inputs Gracefully:** Support touch gestures (tap play/pause, double-tap seek, swipe volume/seekbar, edge-to-edge system bars), Media3 hardware/software decoder reporting (`HW` / `HW+` / `SW`), ClearKey/Widevine DRM status, and optional Android TV D-pad focus integration for `FluidGlass` and `GooeyNav`.
