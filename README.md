<div align="center">
  <img src="resources/logo/logo.png" alt="Leaf-TV Logo" width="120" />
  <h1>🍃 Leaf-TV</h1>
  <p><strong>A Liquid Glass IPTV & Live Streaming web application built with React 19, WebGL2 shaders, and tri-engine playback.</strong></p>

  <p>
    <a href="https://react.dev/"><img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" /></a>
    <a href="https://vitejs.dev/"><img src="https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E" alt="Vite" /></a>
    <a href="https://github.com/video-dev/hls.js/"><img src="https://img.shields.io/badge/HLS.js-000000?style=for-the-badge&logo=hlsdotjs&logoColor=white" alt="HLS.js" /></a>
    <a href="https://github.com/Dash-Industry-Forum/dash.js"><img src="https://img.shields.io/badge/DASH.js-0052CC?style=for-the-badge&logo=dash&logoColor=white" alt="DASH.js" /></a>
    <a href="https://threejs.org/"><img src="https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white" alt="Three.js" /></a>
    <a href="https://gsap.com/"><img src="https://img.shields.io/badge/GSAP-88CE02?style=for-the-badge&logo=greensock&logoColor=black" alt="GSAP" /></a>
    <a href="https://vercel.com/"><img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/License-GPLv3-blue.svg?style=for-the-badge" alt="GPLv3 License" /></a>
  </p>
</div>

<br />

> **Leaf-TV** is a modern web-based IPTV & Live Streaming interface designed to parse multi-format playlists (`.m3u`/`.m3u8`, `.json`, `.xml`) and play live **HLS**, **MPEG-DASH** (including ClearKey / Widevine DRM), and raw **MPEG-TS** feeds directly in the browser. Wrapped in a tactile **Liquid Glass** UI with WebGL2 refraction, GSAP animations, and real-time stream telemetry, it stays smooth even on low-end client hardware via dynamic engine chunking, off-screen compositing guards, and **Eco Mode**.

---

## 📸 Screenshots

> **Note for repository setup:** Save your screenshots under `resources/screenshots/` using the filenames below to replace each placeholder automatically.

### Desktop Overview (Dark Theme)
<p align="center">
  <img src="resources/screenshots/desktop-dark-overview.png" alt="Leaf-TV Desktop Overview — Dark Theme" width="100%" />
</p>
<p align="center">
  <sub><strong>Caption:</strong> Full desktop interface in Dark theme showing the header with the interactive <code>Leaf-TV</code> particle wordmark and live clock, the frosted channel sidebar with <code>GooeyNav</code> category/channel pills and magnetic <code>FluidGlass</code> hover refraction, the 16:9 Liquid Glass video player, and the bottom Now Playing telemetry bar.</sub>
</p>

### Liquid Glass Video Player & Settings Flyout
<p align="center">
  <img src="resources/screenshots/player-liquid-glass-controls.png" alt="Liquid Glass Player Controls and Settings Cog Menu" width="90%" />
</p>
<p align="center">
  <sub><strong>Caption:</strong> Auto-hiding Liquid Glass player overlay featuring centered glass Play/Pause and ±10s seek bubbles, the relative <code>Elapsed &lt;seekbar&gt; Buffered</code> timeline with live-edge catch-up badge, vertical glass volume slider, and the Settings flyout displaying Quality, Subtitle, and Playback Speed controls.</sub>
</p>

### `<CardNav />` Telemetry, Resolution & Language Inspectors
<table>
  <tr>
    <td width="50%" align="center">
      <img src="resources/screenshots/cardnav-video-audio-telemetry.png" alt="CardNav Video and Audio Stream Telemetry" width="100%" />
      <br />
      <sub><strong>Caption 1 — Video & Audio Telemetry:</strong> Two-card <code>&lt;CardNav /&gt;</code> inspector opened from the Now Playing codec stack, displaying full codec strings, <code>HW</code>/<code>HW+</code>/<code>SW</code> decoder detection, DRM status, live FPS, bitrate, and real-time unplayed buffer length.</sub>
    </td>
    <td width="50%" align="center">
      <img src="resources/screenshots/cardnav-resolution-language.png" alt="CardNav Resolution and Audio Track Selector" width="100%" />
      <br />
      <sub><strong>Caption 2 — Resolution & Language Pickers:</strong> Scrollable <code>&lt;CardNav /&gt;</code> selector cards triggered from the <code>RES</code> or <code>LANG</code> telemetry pills, showing adaptive/manual resolutions and localized language names (e.g., <code>English</code>, <code>Portuguese</code>, or <code>Default Track</code>).</sub>
    </td>
  </tr>
</table>

### Staggered Options Menu & Playlist Manager
<table>
  <tr>
    <td width="50%" align="center">
      <img src="resources/screenshots/staggered-menu-playlist.png" alt="Staggered Options Drawer and Custom Playlist Manager" width="100%" />
      <br />
      <sub><strong>Caption 1 — Options Drawer & Playlists:</strong> GSAP-animated right-hand <code>StaggeredMenu</code> showing Audio Track, Video Quality, Minimum Buffer (<code>5–60s</code>), Falling Leaves toggle, Eco Mode toggle, and the Playlist Manager (Online vendor toggle + local <code>.m3u</code>/<code>.json</code>/<code>.xml</code> chooser and status line).</sub>
    </td>
    <td width="50%" align="center">
      <img src="resources/screenshots/light-theme-and-eco-mode.png" alt="Leaf-TV Light Theme Interface" width="100%" />
      <br />
      <sub><strong>Caption 2 — Light Theme & Contrast:</strong> Leaf-TV in Light mode showing adaptive frosted surface tints, deep emerald accents, and clean readability across the sidebar, player bar, and ambient backdrop.</sub>
    </td>
  </tr>
</table>

### Interactive 3D Developer Lanyard & Mobile View
<table>
  <tr>
    <td width="60%" align="center">
      <img src="resources/screenshots/dev-lanyard-3d.png" alt="3D Holographic Developer Lanyard Modal" width="100%" />
      <br />
      <sub><strong>Caption 1 — 3D Developer Badge:</strong> Interactive Three.js holographic <code>&lt;Lanyard /&gt;</code> badge triggered from the footer (<em>"Curious about the dev?"</em>), lazy-loaded on demand.</sub>
    </td>
    <td width="40%" align="center">
      <img src="resources/screenshots/mobile-responsive.png" alt="Leaf-TV Mobile Responsive Drawer and Player" width="100%" />
      <br />
      <sub><strong>Caption 2 — Mobile Layout:</strong> Touch-optimized mobile viewport with slide-out channel drawer, full-width player, and compact telemetry bar.</sub>
    </td>
  </tr>
</table>

---

## ✨ Features at a Glance

### ⚡ Tri-Engine Streaming & DRM Playback
Under the hood, [PlayerSystem](src/player/player.js) inspects each stream and dynamically imports **only** the playback library required:
* **HLS (`.m3u8`) via `hls.js`:** Adaptive Bitrate (ABR) streaming with conservative upgrade heuristics (prevents resolution ping-pong on unstable links), multi-audio tracks, subtitle tracks, and desktop Firefox HDR/SDR fallback safety.
* **MPEG-DASH (`.mpd`) via `dashjs`:** Supports ClearKey (`#EXTVLCOPT:cenc_decryption_key`, `#KODIPROP`, `?ck=` query param) and Widevine (`com.widevine.alpha`) DRM, automatic MPD ClearKey scheme patching, TTML/text track rendering, and capability flags tuned for cross-browser compatibility.
* **Raw MPEG-TS (`.ts`) via `mpegts.js`:** Plays raw live `.ts` feeds via Media Source Extensions (MSE) with worker decoding and automatic buffer cleanup.
* **Native Safari HLS:** Automatically falls back to native HTML5 HLS playback on iOS and macOS Safari.
* **Configurable Minimum Buffer:** Adjust target live buffer duration from **`5` to `60` seconds** (default **`15` seconds**) directly in the Options drawer, synced live across `hls.js`, `dashjs`, and `mpegts.js`.

### 🎞️ Liquid Glass Video Player Overlay
Built with custom frosted glass layers and an SVG distortion filter ([VideoControls.jsx](src/components/VideoControls.jsx)):
* **Tactile Controls:** Centered Play/Pause and ±10s rewind/forward glass bubbles, vertical glass volume tray, Picture-in-Picture (PiP), and Fullscreen toggle.
* **Auto-Hide & Zero Idle Cost:** Controls automatically fade out after `2.5` seconds of inactivity during playback and transition to `visibility: hidden` so inactive blur/SVG filters do not burn GPU cycles over live video.
* **Live-Friendly Timeline:** Displays `Elapsed <seekbar> Buffered` timing relative to stream start alongside a hover timestamp tooltip and one-click **LIVE** catch-up indicator.
* **Cog Settings Flyout:** Glass dropdown selectors for **Quality**, **Subtitle** (populated from DASH text tracks, HLS subtitle tracks, or native HTML5 `<track>`s; automatically disabled/grayed out as `None` when none are served), and **Playback Speed** (`0.5×`, `Normal`, `1.5×`, `2×`).

### 📂 Multi-Format Playlist Management
Managed from the **Playlist** section inside the Options drawer ([playlist.js](src/core/playlist.js)):
* **Online Vendor Playlist Toggle:** Switch seamlessly between the configured remote/local vendor M3U feed and your own playlist. While online mode is active, custom playlist controls are visually grayed out and disabled.
* **Local File Import (`.m3u` / `.m3u8`, `.json`, `.xml`):** Load custom playlists via file picker with automatic format detection, ClearKey metadata extraction, and live status indicators (`<filename> loaded with N channels`, `No playlist loaded`, or `Unsupported playlist`), persisted in `localStorage`.

### 📊 Now Playing Telemetry & `<CardNav />` Inspectors
Docked below the player ([NowPlayingBar.jsx](src/components/NowPlayingBar.jsx) & [CardNav.jsx](src/components/CardNav.jsx)):
* **Compact Stream Summary:** Shows channel logo, live status pill, category badge, favorite toggle, resolution, FPS, bitrate, stacked short codecs (`Video: avc1`, `Audio: aac`), and active audio language.
* **Interactive Cards:**
  * Click **RES** → Single-card scrollable selector of supported stream resolutions (`Auto (Adaptive)` or manual tiers).
  * Click **LANG** → Single-card scrollable audio track list translating ISO codes (`en` → `English`, `pt` → `Portuguese`, or `Default Track` for unlabeled single tracks).
  * Click **Video / Audio** → Two-card live telemetry breakdown showing detailed codec strings, `HW` / `HW+` / `SW` decoder status (`MediaCapabilities`), DRM state (`Active` / `Not Active`), live FPS, bitrate, and unplayed stream buffer length.

### 🎨 Shaders, Themes & Eco Mode
* **Shader-Driven Navigation:** `GlassSurface` frosted containers, `GooeyNav` WebGL2 droplet category & channel indicators, magnetic cursor-following `FluidGlass` hover pill, interactive `ParticleText` header branding, isolated `NavClock`, and pure-CSS ambient falling leaves ([background.js](src/core/background.js)).
* **System / Dark / Light Themes:** Follows OS preference (`system`) by default with manual cycling via the navbar button ([theme.js](src/core/theme.js)).
* **Eco Mode (Low Performance Mode):** One-click toggle that disables expensive CSS `backdrop-filter` passes, WebGL2 `FluidGlass` / `GooeyNav` particles, `ParticleText` glow/repel, and ambient leaf animations for maximum battery life and smooth playback on low-end GPUs.

---

## ⌨️ Keyboard Shortcuts

Control playback and surf channels without leaving the keyboard:

| Key | Action |
| :--- | :--- |
| <kbd>Space</kbd> | **Play / Pause** toggle |
| <kbd>Arrow Left</kbd> | **Rewind** 5 seconds |
| <kbd>Arrow Right</kbd> | **Fast Forward** 5 seconds |
| <kbd>Arrow Up</kbd> | **Channel Surf Up** (load previous channel) |
| <kbd>Arrow Down</kbd> | **Channel Surf Down** (load next channel) |
| <kbd>F</kbd> or <kbd>Enter</kbd> | **Fullscreen** toggle |

---

## 🏗 Architecture & Performance

- **Framework & Bundler:** React 19 + Vite 8
- **Playback Engines:** [hls.js](https://github.com/video-dev/hls.js/), [dashjs](https://github.com/Dash-Industry-Forum/dash.js), [mpegts.js](https://github.com/xqq/mpegts.js) (loaded lazily on demand per stream protocol)
- **Visuals & Motion:** Custom WebGL2 shaders (`FluidGlass`, `GooeyNav`, `GlassSurface`), [GSAP](https://gsap.com/), [Three.js](https://threejs.org/) (`Lanyard` modal lazy-loaded on demand), Hugeicons, CSS3
- **State Persistence:** `localStorage` (theme mode, Eco Mode, ambient leaves, favorite channels, playlist preference/custom playlist, minimum buffer, language & quality preferences)

### Production Bundle & Runtime Optimizations
* **On-demand engine code-splitting:** Initial `player` wrapper is **`27.44 kB`** (`8.67 kB` gzipped), while `hls` (`508.81 kB`), `mpegts` (`269.34 kB`), `dash.all.min` (`819.37 kB`), and the Three.js `DevLanyardModal` (`601.76 kB`) are only fetched when triggered.
* **Zero idle compositing over video:** Auto-hidden player controls transition to `visibility: hidden` and skip timeline React updates while hidden; `StaggeredMenu` sets `visibility: hidden` when closed; off-screen playlist rows use `content-visibility: auto`.
* **Cached geometry & deferred search:** `FluidGlass` caches candidate bounding rects across pointer moves and scopes `hoverOnly` listeners to its own container; channel search uses React `useDeferredValue` so typing remains responsive across large playlists.

---

## 🛠 Installation & Local Development

1. **Clone the repository:**
   ```bash
   git clone https://github.com/hasan-psl/Leaf-TV.git
   cd Leaf-TV
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the Vite development server:**
   ```bash
   npm run dev
   ```
   *Opens on `http://localhost:5173` with instant HMR.*

4. **Build for production:**
   ```bash
   npm run build
   npm run preview
   ```

5. **Configure the Default Online Playlist:**
   Place your `.m3u` / `.m3u8` file inside `resources/stream/` (or point to a remote URL) and update `PLAYLIST_URL` in [src/core/config.js](src/core/config.js). Alternatively, load `.m3u`, `.json`, or `.xml` playlists directly in the UI from **Options → Playlist**.

---

## ☁️ Vercel Deployment

Leaf-TV is configured for zero-configuration deployment on Vercel via [vercel.json](vercel.json):

- **SPA Routing:** Rewrites all routes to `/index.html`.
- **Asset Caching:** Serves compiled `/assets/*` bundles with `Cache-Control: public, max-age=31536000, immutable`.

**To Deploy:**
1. Push your repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/) (**Add New Project**).
3. Keep the auto-detected **Vite** preset and click **Deploy**.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!
Check the [issues page](https://github.com/hasan-psl/Leaf-TV/issues) to get started.

---

<div align="center">
  <p>Made with ❤️ by <a href="https://github.com/hasan-psl">Hasan Imroz</a></p>
</div>
