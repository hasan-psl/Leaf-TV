# Leaf TV — Visual Design Philosophy & Implementation Specification

> **Purpose of this document**: This file defines the complete visual design language, optical material system, color architecture, motion physics, typography, spatial hierarchy, and component patterns of **Leaf TV**. It is written as a portable design specification: place it at the root of any project and instruct an AI or engineer to implement this design system faithfully in that codebase's target framework (Android Views, Jetpack Compose, Web/CSS, Flutter, SwiftUI, etc.).

---

## 1. Core Design Philosophy: "Botanical Liquid Glass"

Leaf TV's aesthetic is built on the contrast between **precision optical glass** and a **living, organic botanical atmosphere**:

1. **Tactile Optical Glass over Living Nature**
   - Foreground interfaces are never opaque flat slabs. Every primary container (screen cards, bottom sheets, floating navigation docks, media info bars, and nested carousels) is rendered as a **curved, translucent acrylic lens** hovering over a continuous, full-bleed ambient nature scene.
   - Because the background moves gently behind translucent surfaces (`~75–80%` opacity on primary panels, `~51%` on nested cards), the UI feels alive, atmospheric, and physically layered without sacrificing text legibility.

2. **Depth Through Simulated Light Refraction (Not Heavy Drop Shadows)**
   - Instead of relying on murky shadows or flat Material cards, surfaces achieve 3D volume through **simulated optical physics**:
     - An **off-center radial refraction bulge** mimicking light passing through curved glass.
     - **Convex edge-bending highlights** along rounded left/right caps on sub-cards and pill docks.
     - A **subtle chromatic accent glow** pooled near a corner or bottom edge, tinting the glass with the user's chosen accent color.
     - A **dual-tone diagonal perimeter bevel** (bright white catchlight at top-left, soft ambient along edges, gentle bounce light at bottom-right).
     - An **ultra-fine top-lip specular sheen** catching overhead light along the upper edge.

3. **Three-Token Dynamic Personalization**
   - The entire visual system derives from **three user-configurable base tokens**:
     1. `backgroundColor` (canvas & glass tint base)
     2. `textColor` (primary foreground ink)
     3. `accentColor` (botanical life, active states, chromatic refraction, and section headers)
   - Every secondary color, glass opacity, divider, tree tint, active pill, and status-bar brightness is computed mathematically from those three tokens and luminance checks—never hardcoded into disconnected theme files.

4. **Calm, Focused, Media-First Framing**
   - Chrome is minimized. Navigation lives in a **single unattached floating capsule dock** suspended above the bottom edge. Primary screens are framed as **swipeable floating glass cards** with generous `5dp` perimeter breathing room so the ambient canvas peeks around all four edges.

---

## 2. Color System & Luminance Rules

### 2.1 Default ("System Theme") Palette
When custom theming is off, the app defaults to a **deep nocturnal slate** paired with **botanical leaf green**:

| Token | Hex / Formula | Role |
|---|---|---|
| `backgroundColor` | `#0D0F17` (night slate) | Root canvas behind ambient art & base for glass tinting |
| `textColor` | `#FFFFFF` | Primary headings, body text, primary icons |
| `accentColor` | `#4CAF50` (Leaf Green) | Primary accent, active indicators, foliage & grass tint |
| `brandMint` | `#0A7A5A` | Brand wordmark / Material `colorPrimary` |
| `brandMintGradient` | `#C5FFE0` → `#64D6A2` / `#B5F5D3` → `#55C994` → `#21845F` | Hero logo & animated leaf illustration gradients |
| `xmlLightBg` / `xmlDarkBg` | `#F5F5F5` / `#121212` | System splash / theme resource fallbacks |
| `xmlLightOnBg` / `xmlDarkOnBg` | `#1E1E1E` / `#E0E0E0` | System theme fallback text colors |

### 2.2 Derived Color Formulas
Given the active `(backgroundColor, textColor, accentColor)`:

| Derived Token | Formula | Usage |
|---|---|---|
| `secondaryTextColor` | `alpha(textColor, 180 / 255)` (`~70.6%`) | Subtitles, metadata, counts, collapse chevrons, stat labels |
| `unselectedDockTextColor` | `alpha(textColor, 130 / 255)` (`~51.0%`) | Inactive tab icon & label in floating dock |
| `glassBaseColor` | `alpha(backgroundColor, 205 / 255)` (`~80.4%`) | Primary full-screen glass cards, info bar, filter/sort sheets |
| `subGlassBaseColor` | `alpha(backgroundColor, 130 / 255)` (`~51.0%`) | Nested convex-lens panels inside a parent glass card |
| `dockBaseColor` | `alpha(backgroundColor, 190 / 255)` (`~74.5%`) | Floating capsule navigation dock |
| `modalSheetGlassBase` | `alpha(blend(backgroundColor, #12141D, 0.70), 230 / 255)` (`~90.2%`) | High-contrast player settings bottom sheet |
| `dividerHairline` | `#22FFFFFF` (`~13%` white) or `#1FFFFFFF` (`~12%` white) | Horizontal section separators |
| `microSurfaceFill` | `#14FFFFFF` / `#18FFFFFF` / `#20FFFFFF` | Logo wells (`10dp` r), horizontal item cards (`14dp` r), stat badges (`8dp` r) |
| `microSurfaceStroke` | `#26FFFFFF` (`1dp`) / `#30FFFFFF` (`1dp`) | Crisp hairline edge on mini cards & stat pills |
| `activeRowHighlight` | `alpha(accentColor, 25 / 255)` (`~9.8%`) | Selected option row background in sheets |
| `activeDockPillFill` | `alpha(accentColor, 55 / 255)` (`~21.6%`) | Active tab pill fill inside dock |
| `activeDockPillStroke` | `alpha(accentColor, 180 / 255)` (`~70.6%`), `1dp` | Active tab pill border inside dock |
| `activeChipFill` | `alpha(accentColor, 140–160 / 255)` (`~55–63%`) | `ACTIVE` status badge & selected chip pills |

### 2.3 Semantic Status Accents
- **Live & Favorites Crimson**: `#FF2D55` (pulsing live dot, favorite state indicator, active favorite bar accent) and `#F44336` (filled heart icon).
  - *Contextual glass shift*: When the currently playing channel is favorited, the player info bar smoothly shifts its glass base to `#381016` at alpha `210` (`~82%`) and its chromatic refraction accent to `#FF2D55`.
- **Player Scrubber Red**: `#FFCC0000` (played track & scrubber), `#77FFFFFF` (buffered), `#33FFFFFF` (unplayed).
- **Switch Controls (Off State)**: Thumb `#9090A0`, track `#449090A0`. (On State: Thumb `accentColor`, track `alpha(accentColor, 120 / 255)`).

### 2.4 Automatic Luminance Contrast Rules
Always compute relative perceptual luminance `L = relativeLuminance(color)` in `[0.0, 1.0]`:
- **System Bars (Status & Navigation)**: `isLight = L(backgroundColor) > 0.45`. Use dark system bar icons when `isLight`, light icons otherwise. Keep system bar backgrounds `TRANSPARENT` with contrast enforcement disabled.
- **Filled Accent Buttons**: Text is `#000000` if `L(accentColor) > 0.45`, else `#FFFFFF`.
- **Active Dock Tab Foreground**: `#000000` if `L(accentColor) > 0.70 && L(backgroundColor) > 0.50`, else `#FFFFFF`.
- **Color Picker Swatches**: Swatch outline stroke is `#000000` if `L(swatch) > 0.45`, else `#FFFFFF` (`3dp` solid when selected; `1dp` at alpha `60/255` when unselected).

---

## 3. Optical Glass Material Recipes

Every glass surface is drawn as a **clipped rounded rectangle** with stacked translucent layers. Do **not** replace these with flat solid fills—the multi-layer specular + bevel stack is the defining signature of this design.

### 3.1 Primitive A: `LiquidGlass` (Primary Cards, Info Bar, Bottom Sheets)
Used on large structural containers (`24dp` radius on cards, `18dp` on compact info bars, `24dp–28dp` top-only radius and `0dp` bottom radius on bottom sheets).

**Layer Stack (bottom to top, clipped to rounded rect):**
1. **Acrylic Base Fill**: Solid fill of `glassBaseColor` (typically `backgroundColor` at `80–90%` opacity).
2. **Off-Center Radial Lensing Highlight**:
   - Center: `(0.35 * w, top + 30px)`
   - Radius: `0.75 * w`
   - Color stops (white `#FFFFFF`): `alpha 55` at `0.0`, `alpha 22` at `0.35`, `alpha 6` at `0.70`, `alpha 0` at `1.0`.
3. **Chromatic Accent Refraction Glow**:
   - Center: `(0.82 * w, top + 0.45 * h)`
   - Radius: `0.65 * w`
   - Color stops (`accentColor`): `alpha 35` at `0.0`, `alpha 10` at `0.50`, `alpha 0` at `1.0`.
4. **Dual-Tone Perimeter Glass Bevel Stroke**:
   - Stroke width: `3px` (`~1–1.2dp`), inset by `strokeWidth / 2`.
   - Linear gradient from `(left, top)` to `(right, bottom)` in white `#FFFFFF`:
     - `alpha 100` at `0.0` (bright top-left catchlight)
     - `alpha 40` at `0.30`
     - `alpha 15` at `0.75` (soft ambient)
     - `alpha 35` at `1.0` (subtle bottom-right bounce light)
5. **Top-Lip Specular Gloss Line**:
   - Horizontal line along `y = top + 1.5px` spanning `x ∈ [left + 0.15 * w, right - 0.15 * w]`.
   - Stroke width: `2.5px`.
   - Linear gradient: `transparent` (`0.0`) → white `alpha 120` (`0.50`) → `transparent` (`1.0`).

### 3.2 Primitive B: `ConvexLensCard` (Nested Sub-Panels)
Used for sub-containers living inside a `LiquidGlass` parent (e.g., discovery carousel containers). Default corner radius: `18dp`.

**Layer Stack (7 layers, clipped to rounded rect):**
1. **Acrylic Base Fill**: `subGlassBaseColor` (`51%` opacity `backgroundColor`).
2. **Center Convex Lens Optical Bulge**:
   - Center: `(0.50 * w, top + 0.35 * h)`, Radius: `max(0.55 * w, 0.85 * h)`.
   - White stops: `alpha 55` (`0.0`), `alpha 22` (`0.35`), `alpha 6` (`0.70`), `alpha 0` (`1.0`).
3. **Left-Cap Convex Edge Bending**:
   - Center: `(left + cornerRadius, centerY)`, Radius: `2.0 * cornerRadius`.
   - White stops: `alpha 50` (`0.0`), `alpha 18` (`0.45`), `alpha 4` (`0.80`), `alpha 0` (`1.0`).
4. **Right-Cap Convex Edge Bending**:
   - Center: `(right - cornerRadius, centerY)`, Radius: `2.0 * cornerRadius`.
   - Same stops as left cap.
5. **Bottom-Right Accent Refraction**:
   - Center: `(right - 0.20 * w, bottom - 0.25 * h)`, Radius: `max(0.45 * w, 0.60 * h)`.
   - `accentColor` stops: `alpha 35` (`0.0`), `alpha 10` (`0.55`), `alpha 0` (`1.0`).
6. **Perimeter Bevel Stroke**:
   - Stroke width: `2.5px`, diagonal white gradient: `alpha 120` (`0.0`) → `35` (`0.30`) → `15` (`0.75`) → `45` (`1.0`).
7. **Top Specular Line**:
   - Line from `left + cornerRadius` to `right - cornerRadius` at `top + 1.5px`, stroke `2px`, white `0 → 140 → 0`.

### 3.3 Primitive C: `ConvexLensDock` (Floating Capsule Navigation Bar)
Used for the unattached floating bottom navigation pill. Geometry is a **true capsule** (`cornerRadius = height / 2`), `56dp` height, `16dp` elevation, `24dp` bottom margin, `6dp` horizontal inner padding.

**Layer Stack (heightened optical brilliance over cards):**
1. **Acrylic Base Fill**: `dockBaseColor` (`backgroundColor` at `alpha 190/255`).
2. **Center Convex Bulge**: Center `(0.50 * w, top + 0.38 * h)`, Radius `0.52 * w`, white stops `alpha 70` (`0.0`) → `28` (`0.32`) → `8` (`0.70`) → `0` (`1.0`).
3. **Left & Right Capsule End-Cap Bending**: Centers `(left + r, centerY)` and `(right - r, centerY)`, Radius `1.5 * r`, white stops `alpha 65` (`0.0`) → `25` (`0.45`) → `5` (`0.80`) → `0` (`1.0`).
4. **Center-Bottom Accent Refraction**: Center `(0.50 * w, bottom - 0.20 * h)`, Radius `0.35 * w`, `accentColor` stops `alpha 40` (`0.0`) → `12` (`0.50`) → `0` (`1.0`).
5. **Bevel Stroke**: `3px` diagonal white gradient `130 → 40 → 20 → 50`.
6. **Top Specular Gloss**: `2px` horizontal line spanning `left + 0.5*r` to `right - 0.5*r`, peaking at white `alpha 160` in the center.

### 3.4 Real-Time Behind-Sheet Hardware Blur
For modal bottom sheets:
- Set the dialog window background to `TRANSPARENT`.
- Enable OS behind-window blur where supported (Android API 31+: `FLAG_BLUR_BEHIND` with `blurBehindRadius = 50` for lightweight sheets, `60` for dense settings sheets).
- Use `FLAG_DIM_BEHIND` with `dimAmount = 0.45f` on dense player overlays so foreground typography remains crisp over live video.

---

## 4. Living Botanical Ambient Canvas & Motion Language

### 4.1 Ambient Background Scene (`FallingLeavesBackground`)
Placed full-bleed (`match_parent × match_parent`) at `z = 0` behind every primary screen. All geometry uses **rounded stroke caps and joins** (`Cap.ROUND`, `Join.ROUND`), clean organic lineart, and zero per-frame allocations.

**Color Derivation (automatically tracks `accentColor`):**
- `treeColor = blend(WHITE, accentColor, 0.40)`
  - Trunk fill: `alpha(treeColor, 50)`
  - Trunk outline & roots: `alpha(treeColor, 200)` (`8dp` trunk contour, `6dp` roots)
  - Primary branches: `alpha(treeColor, 185)` (`3.5dp → 2.5dp`)
  - Outer twigs: `alpha(treeColor, 170)` (`1.8dp → 1.4dp`)
- `foliageColor = blend(WHITE, accentColor, 0.55)` at `alpha 165`, `1.2dp` stroke
- `fallingLeafColor = blend(WHITE, accentColor, 0.45)` at `alpha 217–255` (`0.85–1.0`), `1.8dp` stroke
- `grassColor = accentColor` at `alpha 125–160`, `1.5dp` stroke
- `groundLineColor = alpha(WHITE, 40)`, `1.2dp` stroke
- `windGustColor = alpha(WHITE, ~28% of gust alpha)`, `1.3dp` stroke with `10dp` corner smoothing

**Spatial Composition:**
- **Anchor**: Tree roots sit **center-left** at `(0.24 * width, 0.89 * height)`, aligned horizontally with the floating dock zone; `groundY = rootY + 6dp`.
- **Roots & Grass**: 6 flared organic cubic/quadratic roots spread across the ground line alongside 18 swaying 3-blade grass tufts evenly jittered across the viewport width.
- **Trunk & Bark**: Thick tapered oak/maple trunk (`height = 0.38 * h`, base half-width `48dp`, fork half-width `30dp`) with subtle internal bark lines and a small knot/burl mark.
- **Canopy Boughs**: 4 recursive tapered boughs (recursion depth `3`) sweep upward past the top edge (`y < 0`) and across the upper-right sky (`angles: 42°, -8°, -55°, 22°`). Outer tips (`depth == 3`) carry minimal 3-leaf radiating clusters plus an offset tip pair so the silhouette feels lush without obscuring UI cards.
- **Wind & Falling Leaves**:
  - **3 Wind Gusts**: Curved sinusoidal ribbons drifting diagonally downward-right along the wind vector, smoothly fading in and out.
  - **6 Active Airborne Leaves**: Hollow veined maple/oak lineart leaves (`30×17` unit path, scaled `0.85x–1.25x`) detach from outer branch tips, tumble (`-15°/s` to `+15°/s`) with gentle sinusoidal flutter, land at `groundY`, and **rest on the ground for 15–20 seconds** (fading out over the last `5s`) before recycling.
  - **Performance Option**: Supports an optional `30 fps` battery-conservation frame cap without affecting foreground scroll or video smoothness.

### 4.2 Hero Welcome Animation (`leaf_tv_welcome_animation`)
Displayed on the centered Home card inside a non-interactive transparent container (`512:384` aspect ratio, `3.8s` continuous GPU-composited loop):
- **Ambient Dust**: 6 tiny mint motes (`#8CE8BB`, opacity `0.16`).
- **Wind Ribbons**: Two curved `#83DCB2` strokes (`1.5px–2px`) drifting subtly (`+16px, +8px`) and pulsing opacity (`0 → 0.32 → 0`).
- **Hero Maple Leaf**: Faceted geometric maple silhouette filled with diagonal mint gradient (`#B5F5D3` → `#55C994` → `#21845F`), `#B8F8D6` outline, and `#D5FFE8` veins (`opacity 0.7`). Drifts downward in a gentle pendulum (`-18° → +18° → -13° → +14° → -4°`), fading onto a curved grass ground line (`#5FC995`).
- **Wordmark Reveal**: Once the leaf lands (`65–70%` of cycle), the `"Leaf TV"` wordmark (`76px`, weight `650`, tight `-4` letter-spacing, gradient `#C5FFE0` → `#64D6A2`) slides up `10px` and fades in above a gentle curved `#64D6A2` underline (`opacity 0.55`).

### 4.3 Micro-Interaction Physics
- **Live Indicator Pulse**: `9dp` circular `#FF2D55` dot pulsing alpha `1.0 ↔ 0.2` over `750ms` (`INFINITE`, `REVERSE`).
- **Spin-Out Toolbar Reveal**: Trigger icon rotates `0° → 90°` over `250ms`; the pill toolbar below reveals from `alpha 0, translateY -8dp` to `alpha 1, translateY 0dp` over `250ms` (collapses in `200ms`).
- **Ripple Feedback**: Standard borderless ripples on icon buttons, rectangular ripples on rows, and custom `#33FFFFFF` rounded ripples (`14dp` radius) on horizontal glass cards.
- **Gestural Navigation**: Top-level pages live in a horizontal swipe pager centered on **Home (index 1)**, with **TV (index 0)** on the left and **Settings (index 2)** on the right. Non-interactive hero animations pass touch events straight through to the pager so swipes never snag.

---

## 5. Typography & Iconography

### 5.1 Type Scale & Hierarchy
Use the platform's clean geometric sans-serif (e.g., Inter / Roboto / SF Pro). Hierarchy is driven by **weight, size, uppercase tracking, and alpha** rather than font-family mixing:

| Role | Size | Weight | Tracking | Color |
|---|---|---|---|---|
| Hero Welcome Title | `26sp` | Bold | `+0.02em` | `textColor` |
| Page Main Header (No Topbar) | `22sp` | Bold | Default | `textColor` |
| Card / Sheet Header Title | `17–18sp` | Bold | Default | `textColor` |
| Setting / List Row Primary | `15–16sp` | Regular (settings/list) / Bold (sheet options & category headers) | Default | `textColor` |
| Carousel Section Heading | `14sp` | Bold | Default | `textColor` |
| Dock Tab Label & Speed/Ratio Chip | `13sp` | Bold (active) / Regular (inactive) | Default | Active contrast / `unselectedDockText` |
| Subtitles, Counts, Grid Labels, Pill Toolbar | `12sp` | Regular (subtitles/grid) / Bold (toolbar pills & stat values) | Default | `secondaryTextColor` / `textColor` |
| Section Eyebrows (Settings & Sheets) | `11–12sp` | Bold, ALL CAPS | `+0.06em` to `+0.08em` | `accentColor` (Settings) / `#C0C0D0` or `#A0A0B8` (Sheets) |
| Micro-Labels (`RES`, `BITRATE`, `FPS`, `ACTIVE`) | `9–10sp` | Bold, ALL CAPS | Default | `secondaryTextColor` / `#FFFFFF` on badge |

### 5.2 Iconography Rules
- Standard `24dp × 24dp` geometric vector glyphs (clean filled or crisp stroke paths).
- **Sizing by context**:
  - Dock tab icons: `22dp` (`8dp` start margin before label)
  - Card/toolbar action buttons: `36dp × 36dp` touch target (`6dp` inner padding)
  - Spin-out toolbar pill icons & discovery section icons: `16dp`
  - Sheet header icons: `24–26dp`
  - Player overlay center controls: `64dp` Play/Pause flanked by `52dp` Rewind/Fast-Forward (`24dp` gap)
  - Player overlay bottom utility buttons: `40dp × 40dp` (`8dp` padding)
- **Tinting**: Icons inherit `textColor` (headers/toolbars), `secondaryTextColor` (close buttons/chevrons), `accentColor` (discovery headings & settings sheet icon), or semantic `#FF2D55`/`#F44336` (favorites).

---

## 6. Spatial Layout & Screen Architecture

### 6.1 Global Shell (`MainActivity` Pattern)
```
┌─────────────────────────────────────────┐ ← Edge-to-edge transparent system bars
│ FallingLeavesBackground (full-bleed)    │
│ ┌─────────────────────────────────────┐ │ ← 5dp outer padding around card
│ │ LiquidGlass Card (24dp corners)     │ │
│ │                                     │ │
│ │   Active Page Content               │ │
│ │   (Swipeable: TV | Home | Settings) │ │
│ │                                     │ │
│ └─────────────────────────────────────┘ │
│               90dp bottom clearance     │
│     ╭─────────────────────────────╮     │ ← 56dp height, 24dp bottom margin
│     │  [TV]   (● Home)   [Prefs]  │     │   ConvexLensDock (capsule)
│     ╰─────────────────────────────╯     │
└─────────────────────────────────────────┘
```
- **Safe Areas**: Apply system-bar insets as padding on the root container so the dock and cards never collide with gesture bars or status cutouts.
- **Dock Tab Geometry**: Each tab is `44dp` tall with `16dp` horizontal padding; active tab receives a `22dp`-radius tinted pill (`alpha(accentColor, 55)` + `1dp` stroke `alpha(accentColor, 180)`).

### 6.2 Screen Patterns

#### A. Home / Welcome Card (`page_home`)
- Centered composition inside a `LiquidGlass` card (`24dp` radius, `8dp` elevation).
- Top (`20dp` horizontal & top margin): `512:384` non-interactive animated hero illustration.
- Below (`16dp` gap): `26sp` bold welcome headline (`+0.02em` tracking).
- Below (`8dp` gap): `14sp` muted subtitle.

#### B. Content Browser Card (`page_tv`)
- **Top Header Bar** (`14dp` horizontal, `12dp` top, `8dp` bottom padding):
  - *Left*: `36dp` options toggle button (rotates `90°` on expand).
  - *Center*: Pulsing `9dp` `#FF2D55` live dot + `18sp` bold title (`8dp` gap).
  - *Right*: `36dp` quick-favorites filter heart toggle.
- **Collapsible Pill Toolbar** (`16dp` horizontal, `6dp` vertical padding):
  - Horizontal row of `32dp`-tall capsule pills (`#33FFFFFF` fill, `10dp` horizontal padding, `8dp` gap) with `16dp` icon + `12sp` bold label (`View: List/Grid`, `Sort`, `Filter`).
- **List & Grid Modes**:
  - *Collapsible Category Header*: `16dp` horizontal padding, `14dp` top / `10dp` bottom padding, bold `16sp` title, `12sp` `(count)`, `22dp` rotating chevron (`0°` expanded / `180°` collapsed).
  - *List Row*: `24dp` horizontal / `12dp` vertical padding; `48×36dp` logo box (`#11888888` subtle well) + `16dp` gap + `16sp` title (max 2 lines) + `40dp` favorite toggle.
  - *Grid Tile*: **3 columns in portrait, 5 in landscape**; `8dp` padding, centered `80×60dp` logo + `4dp` gap + centered `12sp` 2-line label + `28dp` favorite button pinned to top-end corner.

#### C. Preferences Card (`page_settings`)
- Scrollable vertical stack inside a `LiquidGlass` card (`20dp` horizontal, `24dp` top padding) with **no top bar**—starts directly with `22sp` bold `"Preferences"` (`18dp` bottom margin).
- Groups separated by `1dp` `#22FFFFFF` hairlines (`20dp` bottom margin).
- Each group begins with a `12sp` bold ALL-CAPS `accentColor` eyebrow (`+0.06em` tracking, `8dp` bottom margin).
- Toggle rows use `16sp` title (`10dp` vertical padding) paired with a `12sp` `secondaryTextColor` explanatory subtitle (`14dp` bottom margin).
- Action buttons (e.g., `"Pick"`) are solid `accentColor` pills with automatic luminance-checked foreground text.
- Dependent controls (e.g., Local Playlist when Online Mode is on, or Theme Config when System Theme is on, or 30fps lock when animation is off) dim gracefully (`alpha = 0.4f–0.5f`) and disable interaction.

#### D. Media Player & Discovery Stack (`activity_player`)
1. **Background**: Full-bleed `FallingLeavesBackground` behind everything in portrait.
2. **Video Viewport**: Top-pinned `16:9` player. Overlay scrim `#44000000`, centered `64dp` Play/Pause + `52dp` ±5s seek buttons (`24dp` spacing), bottom control bar `#88000000` with `2dp` `#FFCC0000` progress bar and `40dp` settings/aspect/fullscreen icons. In fullscreen, hides info & discovery cards and expands edge-to-edge landscape.
3. **Floating Now-Playing Glass Bar** (`layoutInfoBar`): `8dp` horizontal & top margin, `18dp` corner radius `LiquidGlass` panel (`16dp` horizontal, `10dp` vertical padding).
   - *Left*: Favorite heart (`16dp`, `#FF2D55`, shown when favorited) + `16sp` bold title + `12sp` subtitle. Supports **double-tap** to toggle favorite, shifting the bar's glass base to `#381016` and accent glow to `#FF2D55`.
   - *Right*: Three compact telemetry pills (`bg_stat_badge`: `8dp` radius, `#20FFFFFF` fill, `#30FFFFFF` `1dp` stroke, `8dp` horizontal / `4dp` vertical padding, `6dp` gap) stacking `9sp` bold uppercase label (`RES`, `BITRATE`, `FPS`) over `12sp` bold value.
4. **Discovery Glass Panel** (`cardDiscoveryGlass`): Fills remaining height (`8dp` margins, `24dp` radius `LiquidGlass` container, `8dp`/`10dp` inner padding).
   - Inside a `NestedScrollView`, each recommendation row sits in its own **`ConvexLensCard`** (`18dp` radius, `10dp` padding, `12dp` bottom margin, `4dp` elevation):
     - Header: `16dp` `accentColor` icon (or `#FF2D55` heart for Favorites) + `8dp` gap + `14sp` bold title.
     - Horizontal Carousel: `120dp`-wide mini glass cards (`4dp` horizontal margin, `8dp` padding, `14dp` radius, `#18FFFFFF` fill, `#26FFFFFF` `1dp` stroke, `#33FFFFFF` ripple) containing an `84×60dp` logo well (`10dp` radius, `#14FFFFFF` fill, `4dp` padding) and centered `12sp` 2-line title (`8dp` top margin).

#### E. Modal Glass Bottom Sheets (Sort, Filter, Playback Settings, Theme Config)
- **Container**: `LiquidGlass` background (`24dp–28dp` top corners, `0dp` bottom corners) + OS behind-sheet blur (`50–60px` radius) + transparent window. In landscape, constrain sheet width to `max(55% viewportWidth, 380dp)`.
- **Chrome**:
  1. Centered top drag handle: `44dp × 5dp`, `3dp` radius, `#55FFFFFF` (or `alpha(accentColor, 100)`).
  2. Header row (`20dp` horizontal, `8dp` vertical padding): `24–26dp` icon + `12dp` gap + `17–18sp` bold title + `36dp` close button (`ic_close`).
  3. `1dp` `#22FFFFFF` hairline divider (`16dp` horizontal margin).
- **Content Controls**:
  - *Selectable List Rows*: `20–22dp` checkmark icon (hidden/invisible when unselected, `accentColor` when active), `14dp` gap, `14–15sp` bold title + optional `12sp` bullet-separated (`•`) technical subtitle. Active row gets `alpha(accentColor, 25)` background and a `6dp`-radius `ACTIVE` badge (`alpha(accentColor, 140)` fill, `10sp` bold white text).
  - *Pill Chips (Speed / Aspect Ratio)*: `20dp` capsule radius, `14dp` horizontal / `8dp` vertical padding, `8dp` gap, `13sp` text. Active: `alpha(accentColor, 160)` fill + bold white text; Inactive: `#FFFFFF` at alpha `20` fill + `1px` border at alpha `40` + white text at alpha `200`.
  - *Theme Color Swatches*: Horizontal scrolling rows of `38dp` circular swatches (`5dp` margin) across curated whites/slates, reds, pinks, purples, blues, cyans, greens, yellows, oranges, and browns; auto-scrolls to the currently selected swatch.

---

## 7. Implementation Checklist for Porting to Another Project

When applying this design philosophy to a new project (regardless of platform or framework):

1. **Establish the 3-Token Theme Store**: Expose `backgroundColor` (`#0D0F17`), `textColor` (`#FFFFFF`), and `accentColor` (`#4CAF50`) along with all derived alpha/luminance helpers from Section 2.
2. **Build the Ambient Canvas**: Implement a full-screen background layer beneath the main app shell featuring organic lineart (or themed ambient flora/particles derived from `accentColor`) with smooth sinusoidal motion and low CPU/GPU overhead.
3. **Implement the 3 Optical Glass Primitives**: Recreate `LiquidGlass`, `ConvexLensCard`, and `ConvexLensDock` using your platform's 2D canvas, shaders, or layered gradients—preserving the off-center radial bulge, edge-cap bending, accent corner glow, diagonal perimeter bevel stroke, and top-lip specular line.
4. **Apply the Shell & Framing**: Use edge-to-edge transparent system bars, frame primary views in rounded `24dp` `LiquidGlass` cards with `5dp` outer margin, and float a `56dp`-tall `ConvexLensDock` capsule `24dp` above the bottom inset with `90dp` content clearance.
5. **Style Modals as Blurred Glass Sheets**: Give every modal sheet `24–28dp` top corners, behind-sheet blur where available, a `44×5dp` drag handle, `1dp` `#22FFFFFF` divider, tracked uppercase section labels, and `ACTIVE` / pill selection states.
6. **Enforce Dynamic Contrast & Feedback**: Run luminance checks on every user-chosen background/accent color for system icons, buttons, dock pills, and swatches; preserve semantic `#FF2D55` for live/favorite states and smooth `200–250ms` transitions for collapsible toolbars.
