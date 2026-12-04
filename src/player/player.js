// Engines (hls.js, mpegts.js, dashjs) are dynamically imported per stream format
// so low-end clients only parse/compile the engine required for the active channel.
let _hlsMod = null;
let _mpegtsMod = null;
let _dashMod = null;

async function loadHlsLib() {
  if (!_hlsMod) {
    _hlsMod = (await import('hls.js')).default;
  }
  return _hlsMod;
}

async function loadMpegtsLib() {
  if (!_mpegtsMod) {
    _mpegtsMod = (await import('mpegts.js')).default;
  }
  return _mpegtsMod;
}

async function loadDashLib() {
  if (!_dashMod) {
    _dashMod = await import('dashjs');
  }
  return _dashMod;
}

/**
 * PlayerSystem — dual-engine video player
 *
 *  • .m3u8 / HLS  → HLS.js
 *  • .ts  (raw MPEG-TS live stream) → mpegts.js
 *  • Safari / iOS → native HLS (no library needed)
 */
const MIN_BUFFER_KEY = 'player-min-buffer';
const DEFAULT_MIN_BUFFER_SEC = 15;
const MIN_BUFFER_BOUND = 5;
const MAX_BUFFER_BOUND = 60;

export function clampMinBufferSeconds(value) {
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_MIN_BUFFER_SEC;
  return Math.min(MAX_BUFFER_BOUND, Math.max(MIN_BUFFER_BOUND, parsed));
}

export class PlayerSystem {
  constructor(videoElementId, errorOverlayId) {
    this.videoElementId = videoElementId;
    this.errorOverlayId = errorOverlayId;

    this.hls = null; // HLS.js instance
    this.mts = null; // mpegts.js instance
    this.dash = null; // dash.js instance
    this.videoElement = null;
    this.subtitleContainer = null;
    this.onTracksChangedCallback = null;
    this.onWarningCallback = null;
    this.currentStreamOptions = {};
    this._decoderCache = new Map();
    this._fpsSample = { frames: 0, time: 0, fps: null };
    this._removedVideoCodec = null;
    this._videoCheckTimer = null;
    this._loadSeq = 0;

    this.prefLanguage = localStorage.getItem('player-pref-lang') || 'und';
    this.prefQuality = localStorage.getItem('player-pref-quality') || 'auto';
    this.minBufferSeconds = clampMinBufferSeconds(localStorage.getItem(MIN_BUFFER_KEY));
  }

  setSubtitleContainer(element) {
    this.subtitleContainer = element || null;
    if (this.dash && this.subtitleContainer) {
      try {
        this.dash.attachTTMLRenderingDiv(this.subtitleContainer);
      } catch (_) {}
    }
  }

  // ─── Init ─────────────────────────────────────────────────────────────────

  async init() {
    this.videoElement = document.getElementById(this.videoElementId);
    if (!this.videoElement) {
      console.error('[Player] Video element not found');
      return false;
    }

    const mseOk = typeof MediaSource !== 'undefined' || typeof window?.ManagedMediaSource !== 'undefined';
    const nativeHls = !!this.videoElement.canPlayType('application/vnd.apple.mpegurl');

    if (!mseOk && !nativeHls) {
      this.showErrorOverlay('Your browser does not support HLS streaming.');
      return false;
    }

    console.log(`[Player] Ready  MSE=${mseOk}  native-HLS=${nativeHls}`);
    return true;
  }

  // ─── Load ─────────────────────────────────────────────────────────────────

  async loadStream(url, options = {}) {
    if (!this.videoElement) return;

    const loadId = ++this._loadSeq;
    this.hideErrorOverlay();
    this._destroyAll();
    this.currentStreamOptions = options || {};
    this._fpsSample = { frames: 0, time: 0, fps: null };

    const streamUrl = url.trim();
    console.log('[Player] Loading:', streamUrl);

    // Route by URL type
    if (this._isDashUrl(streamUrl, options)) {
      await this._loadDash(streamUrl, options, loadId);
    } else if (this._isTsUrl(streamUrl)) {
      await this._loadMpegTs(streamUrl, loadId);
    } else {
      await this._loadHls(streamUrl, loadId);
    }
  }

  /** True for DASH streams */
  _isDashUrl(url, options = {}) {
    if (/(?:\.mpd(?:[?#].*)?$|\/mpd(?:[?#].*)?$|format=mpd)/i.test(url)) {
      return true;
    }
    const hasClearKeys = options?.clearkeys && Object.keys(options.clearkeys).length > 0;
    return Boolean(hasClearKeys && !/\.m3u8?(?:[?#].*)?$/i.test(url) && !this._isTsUrl(url));
  }

  /** True for bare .ts streams (raw MPEG-TS, NOT HLS segments) */
  _isTsUrl(url) {
    // Match a path ending in .ts (with optional query string)
    return /\.ts(\?.*)?$/i.test(url);
  }

  // ─── HLS.js engine ────────────────────────────────────────────────────────

  async _loadHls(url, loadId) {
    const Hls = await loadHlsLib();
    if (loadId !== this._loadSeq || !this.videoElement) return;

    // Safari / iOS: native HLS — no library needed
    if (!Hls.isSupported()) {
      this.videoElement.src = url;
      this.videoElement.play().catch(e => console.warn('[Player] Autoplay blocked:', e));
      return;
    }

    const minBuf = clampMinBufferSeconds(this.minBufferSeconds);

    this.hls = new Hls({
      manifestLoadingMaxRetry: 6,
      manifestLoadingRetryDelay: 500,
      manifestLoadingMaxRetryTimeout: 8000,
      levelLoadingMaxRetry: 6,
      levelLoadingRetryDelay: 500,
      fragLoadingMaxRetry: 6,
      fragLoadingRetryDelay: 500,
      maxBufferLength: Math.max(minBuf + 15, 30),
      maxMaxBufferLength: Math.max(minBuf * 2, 90),
      maxBufferSize: 120 * 1000 * 1000, // 120MB buffer limit
      backBufferLength: 30,
      liveSyncDuration: minBuf + 4,
      liveMaxLatencyDuration: Math.max(minBuf + 20, Math.round(minBuf * 1.6)),
      enableWorker: true,
      startLevel: -1, // Automatic initial quality
      // Conservative Auto ABR: verify sustained throughput before upgrading resolution
      abrEwmaDefaultEstimate: 1000000,
      abrEwmaFastLive: 8.0,
      abrEwmaSlowLive: 20.0,
      abrEwmaFastVoD: 8.0,
      abrEwmaSlowVoD: 20.0,
      abrBandWidthFactor: 0.85,
      abrBandWidthUpFactor: 0.45,
      abrMaxWithRealBitrate: true,
    });

    this.hls.loadSource(url);
    this.hls.attachMedia(this.videoElement);

    this.hls.on(Hls.Events.MANIFEST_PARSED, () => {
      console.log('[Player] HLS manifest parsed — playing');
      this._filterUnsupportedHlsHdrLevels();
      this.videoElement.play().catch(e => console.warn('[Player] Autoplay blocked:', e));
      this._applyPersistedQuality();
      this._applyPersistedAudio();
      this._notifyTracksChanged();
      this._scheduleAudioOnlyCheck();
    });

    this.hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => this._notifyTracksChanged());
    this.hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => this._notifyTracksChanged());
    this.hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, () => this._notifyTracksChanged());
    this.hls.on(Hls.Events.LEVEL_SWITCHED, () => this._notifyTracksChanged());
    this.hls.on(Hls.Events.FRAG_CHANGED, () => this._notifyTracksChanged());

    this.hls.on(Hls.Events.ERROR, (_evt, data) => {
      console.warn('[HLS Error]', data.type, data.details, data.fatal ? '(FATAL)' : '');
      if (!data.fatal) return;

      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        console.warn('[Player] Fatal network error — retrying...');
        this.hls.startLoad();
      } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        console.warn('[Player] Fatal media error — recovering...');
        this.hls.recoverMediaError();
      } else {
        this.hls.destroy();
        this.hls = null;
        this.showErrorOverlay(this._hlsErrorMessage(data, Hls));
      }
    });
  }

  // ─── dash.js engine ───────────────────────────────────────────────────────

  _hexToClearKeyBase64(hexOrBase64) {
    const clean = String(hexOrBase64).trim().replace(/^0x/i, '');
    const hexOnly = clean.replace(/-/g, '');
    if (/^[0-9a-f]+$/i.test(clean.replace(/-/g, '')) && hexOnly.length >= 16 && hexOnly.length % 2 === 0) {
      const pairs = hexOnly.match(/[0-9a-f]{2}/gi);
      const raw = pairs.map((a) => String.fromCharCode(parseInt(a, 16))).join('');
      return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    return clean.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  _buildClearKeysMap(keysHex) {
    const clearkeys = {};
    for (const [kidHex, keyHex] of Object.entries(keysHex || {})) {
      if (!kidHex || !keyHex) continue;
      clearkeys[this._hexToClearKeyBase64(kidHex)] = this._hexToClearKeyBase64(keyHex);
    }
    return clearkeys;
  }

  /**
   * Many ClearKey IPTV DASH manifests only advertise Widevine/PlayReady/cenc
   * ContentProtection tags. Inject ClearKey schemeIdUri so dash.js selects
   * org.w3.clearkey and applies the supplied keys instead of stalling on EME.
   */
  _patchManifestForClearKey(xmlText, keepWidevine = false) {
    if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
      return xmlText;
    }

    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.querySelector('parsererror') || !doc.documentElement) {
      return xmlText;
    }

    const CLEARKEY_SCHEME = 'urn:uuid:e2719d58-a985-b3c9-781a-b030af78d30e';
    const W3C_CLEARKEY_SCHEME = 'urn:uuid:1077efec-c0b2-4d02-ace3-3c1e52e2fb4b';
    const MP4_PROTECTION_SCHEME = 'urn:mpeg:dash:mp4protection:2011';
    const DRM_TO_STRIP = new Set([
      'urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed', // Widevine
      'urn:uuid:9a04f079-9840-4286-ab92-e65be0885f95', // PlayReady
      'urn:uuid:94ce86fb-07ff-4f43-adb8-93d2fa968ca2', // FairPlay
      'urn:microsoft:playready',
    ]);
    if (keepWidevine) {
      DRM_TO_STRIP.delete('urn:uuid:edef8ba9-79d6-4ace-a3c8-27dcd51d21ed');
    }

    // Strip conflicting Widevine/PlayReady/FairPlay ContentProtection tags anywhere in MPD
    const cpNodes = Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'ContentProtection'
    );
    for (const cp of cpNodes) {
      const scheme = (cp.getAttribute('schemeIdUri') || '').trim().toLowerCase();
      if (DRM_TO_STRIP.has(scheme)) {
        cp.parentNode?.removeChild(cp);
      }
    }

    // dash.js reads ContentProtection from AdaptationSet (ignoring Representation-only tags),
    // so ensure both mp4protection (if present on a child Representation) and ClearKey exist
    // directly on every AdaptationSet.
    const mpdNs = doc.documentElement.namespaceURI || null;
    const adaptationSets = Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'AdaptationSet'
    );

    for (const asEl of adaptationSets) {
      const directCps = Array.from(asEl.children || []).filter(
        (el) => el.localName === 'ContentProtection'
      );

      const hasDirectMp4Prot = directCps.some(
        (el) => (el.getAttribute('schemeIdUri') || '').trim().toLowerCase() === MP4_PROTECTION_SCHEME
      );
      if (!hasDirectMp4Prot) {
        const nestedMp4Prot = Array.from(asEl.getElementsByTagName('*')).find(
          (el) =>
            el.localName === 'ContentProtection' &&
            (el.getAttribute('schemeIdUri') || '').trim().toLowerCase() === MP4_PROTECTION_SCHEME
        );
        if (nestedMp4Prot) {
          const clonedMp4 = nestedMp4Prot.cloneNode(true);
          asEl.insertBefore(clonedMp4, asEl.firstChild);
        }
      }

      const hasDirectClearKey = directCps.some((el) => {
        const s = (el.getAttribute('schemeIdUri') || '').trim().toLowerCase();
        return s === CLEARKEY_SCHEME || s === W3C_CLEARKEY_SCHEME;
      });
      if (!hasDirectClearKey) {
        const ckNode = mpdNs
          ? doc.createElementNS(mpdNs, 'ContentProtection')
          : doc.createElement('ContentProtection');
        ckNode.setAttribute('schemeIdUri', CLEARKEY_SCHEME);
        ckNode.setAttribute('value', 'ClearKey');
        asEl.insertBefore(ckNode, asEl.firstChild);
      }
    }

    return new XMLSerializer().serializeToString(doc);
  }

  _isFirefoxDesktop() {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    return /Firefox\//i.test(ua) && !/Android|Mobile|Tablet/i.test(ua);
  }

  _isHdrOrHevcCodec(codec = '') {
    return /^(?:hvc1|hev1|dvhe|dvh1|vp09\.0[23]|av01\.0\.\d+M\.1[02])/i.test(String(codec).trim());
  }

  _canPlayVideoCodec(codec) {
    if (!codec || typeof MediaSource === 'undefined') return true;
    const mime = codec.includes('/')
      ? codec
      : `video/mp4; codecs="${String(codec).replace(/"/g, '')}"`;
    try {
      return MediaSource.isTypeSupported(mime);
    } catch {
      return false;
    }
  }

  _filterUnsupportedHlsHdrLevels() {
    if (!this.hls || !Array.isArray(this.hls.levels) || this.hls.levels.length === 0) return;
    const levels = this.hls.levels;
    const hasSdrFallback = levels.some(
      (lvl) => lvl.videoCodec && !this._isHdrOrHevcCodec(lvl.videoCodec) && this._canPlayVideoCodec(lvl.videoCodec)
    );
    if (hasSdrFallback && this._isFirefoxDesktop()) {
      // Prevent ABR from switching into an HEVC/HDR tier when SDR AVC fallback exists
      const highestSdrIdx = levels.reduce(
        (best, lvl, idx) => (!this._isHdrOrHevcCodec(lvl.videoCodec || '') ? idx : best),
        -1
      );
      if (highestSdrIdx >= 0 && this.hls.levels.some((l) => this._isHdrOrHevcCodec(l.videoCodec || ''))) {
        this.hls.autoLevelCapping = highestSdrIdx;
      }
    }
    const allUnsupported = levels.every(
      (lvl) => lvl.videoCodec && !this._canPlayVideoCodec(lvl.videoCodec)
    );
    if (allUnsupported) {
      const sampleCodec = levels[0]?.videoCodec || 'HDR/HEVC';
      this.showWarningBanner(
        `Video codec (${sampleCodec}) is unsupported by this browser — playing audio only.`
      );
    }
  }

  _scheduleAudioOnlyCheck() {
    clearTimeout(this._videoCheckTimer);
    this._videoCheckTimer = setTimeout(() => {
      const v = this.videoElement;
      if (!v) return;
      // If stream is actively running / has audio readyState >= 2 yet zero video dimensions
      if (v.readyState >= 2 && v.videoWidth === 0 && v.videoHeight === 0) {
        const codecLabel = this._removedVideoCodec || this._getPlaybackInfo()?.videoCodec || 'HEVC / HDR';
        this.showWarningBanner(
          `Video track (${codecLabel}) cannot be decoded by this browser — playing audio only.`
        );
      } else if (v.videoWidth > 0) {
        this._hideWarningBanner();
      }
    }, 4500);
  }

  async _loadDash(url, options = {}, loadId) {
    const { MediaPlayer, Debug } = await loadDashLib();
    if (loadId !== this._loadSeq || !this.videoElement) return;

    const minBuf = clampMinBufferSeconds(this.minBufferSeconds);
    const isFirefoxDesktop = this._isFirefoxDesktop();

    this.dash = MediaPlayer().create();

    this.dash.updateSettings({
      debug: {
        logLevel: Debug.LOG_LEVEL_NONE
      },
      streaming: {
        capabilities: {
          // Desktop Firefox MediaCapabilities rejects PQ/HLG transferFunction/HDR metadata
          // even when MediaSource can decode the bitstream, causing dash.js to drop all video tracks.
          useMediaCapabilitiesApi: !isFirefoxDesktop,
          filterVideoColorimetryEssentialProperties: false,
          filterHDRMetadataFormatEssentialProperties: false,
        },
        timeShiftBuffer: {
          calcFromSegmentTimeline: true,
          fallbackToSegmentTimeline: true
        },
        delay: {
          liveDelay: minBuf,
          useSuggestedPresentationDelay: false
        },
        buffer: {
          initialBufferLevel: Math.min(minBuf, 20),
          bufferTimeDefault: Math.max(minBuf + 5, 20),
          bufferTimeAtTopQuality: Math.max(minBuf + 15, 35),
          bufferTimeAtTopQualityLongForm: Math.max(minBuf + 30, 60),
          bufferToKeep: Math.max(20, Math.round(minBuf * 0.5))
        },
        abr: {
          initialBitrate: {
            video: 1000
          },
          rules: {
            insufficientBufferRule: {
              active: true
            },
            switchHistoryRule: {
              active: true,
              parameters: {
                sampleSize: 8,
                switchPercentageThreshold: 0.15
              }
            },
            droppedFramesRule: {
              active: true
            }
          },
          throughput: {
            bandwidthSafetyFactor: 0.55,
            sampleSettings: {
              live: 6,
              vod: 6
            },
            ewma: {
              throughputFastHalfLifeSeconds: 8,
              throughputSlowHalfLifeSeconds: 18
            }
          }
        }
      }
    });

    this.dash.initialize(this.videoElement, null, true);

    if (this.subtitleContainer) {
      try {
        this.dash.attachTTMLRenderingDiv(this.subtitleContainer);
      } catch (_) {}
    }

    let keysHex = options?.clearkeys ? { ...options.clearkeys } : null;

    // Check for clearkey in URL query parameter `ck=`
    try {
      const urlObj = new URL(url, window.location.href);
      const ckParam = urlObj.searchParams.get('ck');
      if (ckParam) {
        const decoded = atob(ckParam);
        const urlKeysHex = JSON.parse(decoded);
        keysHex = { ...(keysHex || {}), ...urlKeysHex };

        // Remove the ck param so the player doesn't send it to the server
        urlObj.searchParams.delete('ck');
        url = urlObj.toString();
      }
    } catch (e) {
      console.warn('[Player] Failed to parse ClearKey from URL', e);
    }

    const protectionData = {};
    const hasClearKeys = Boolean(keysHex && Object.keys(keysHex).length > 0);
    if (hasClearKeys) {
      const clearkeys = this._buildClearKeysMap(keysHex);
      if (Object.keys(clearkeys).length > 0) {
        this.dash.updateSettings({
          streaming: {
            protection: {
              ignoreEmeEncryptedEvent: true
            }
          }
        });
        protectionData['org.w3.clearkey'] = {
          clearkeys,
          initDataTypes: ['keyids', 'cenc'],
          priority: 0
        };
        this.dash.addResponseInterceptor(async (response) => {
          if (typeof response?.data === 'string' && response.data.includes('<MPD')) {
            try {
              response.data = this._patchManifestForClearKey(
                response.data,
                Boolean(options?.drm?.widevineLicenseUrl)
              );
            } catch (err) {
              console.warn('[Player] Failed to patch MPD for ClearKey:', err);
            }
          }
          return response;
        });
        console.log('[Player] DASH ClearKey configured');
      }
    }

    if (options?.drm?.widevineLicenseUrl) {
      protectionData['com.widevine.alpha'] = {
        serverURL: options.drm.widevineLicenseUrl,
        priority: hasClearKeys ? 1 : 0
      };
    }

    if (Object.keys(protectionData).length > 0) {
      this.dash.setProtectionData(protectionData);
    }

    this.dash.attachSource(url);

    this.dash.on(MediaPlayer.events.STREAM_INITIALIZED, () => {
      const videoTracks = this.dash?.getTracksFor?.('video') || [];
      const audioTracks = this.dash?.getTracksFor?.('audio') || [];
      if (videoTracks.length === 0 && audioTracks.length > 0) {
        const codecLabel = this._removedVideoCodec || 'HEVC / HDR';
        this.showWarningBanner(
          `Video track (${codecLabel}) is not supported by this browser — playing audio only.`
        );
      }
      this._notifyTracksChanged();
      this._scheduleAudioOnlyCheck();
    });

    this.dash.on(MediaPlayer.events.ADAPTATION_SET_REMOVED_NO_CAPABILITIES, (e) => {
      const as = e?.adaptationSet;
      if (as?.mimeType?.startsWith('video')) {
        this._removedVideoCodec = as.codecs || 'HEVC / HDR';
      }
    });

    this.dash.on(MediaPlayer.events.TEXT_TRACKS_ADDED, () => {
      this._notifyTracksChanged();
    });

    this.dash.on(MediaPlayer.events.QUALITY_CHANGE_RENDERED, () => {
      this._notifyTracksChanged();
    });

    this.dash.on(MediaPlayer.events.TRACK_CHANGE_RENDERED, () => {
      this._notifyTracksChanged();
    });

    this.dash.on(MediaPlayer.events.KEY_SYSTEM_SELECTED, (e) => {
      if (e?.error) {
        console.warn('[DASH DRM KeySystem Error]', e.error);
      }
    });

    this.dash.on(MediaPlayer.events.KEY_SESSION_CREATED, (e) => {
      if (e?.error) {
        console.warn('[DASH DRM Session Error]', e.error);
      }
    });

    this.dash.on(MediaPlayer.events.KEY_ERROR, (e) => {
      console.warn('[DASH DRM Key Error]', e);
    });

    this.dash.on(MediaPlayer.events.PLAYBACK_METADATA_LOADED, () => {
      console.log('[Player] DASH manifest parsed — buffering to target');
      this._notifyTracksChanged();
    });

    this.dash.on(MediaPlayer.events.ERROR, (e) => {
      console.warn('[DASH Error]', e);
      if (e.error === 'download') {
        this.showErrorOverlay('Stream unreachable — network error.');
      } else {
        const errMsg = typeof e.error === 'object' ? (e.error.message || e.error.code || JSON.stringify(e.error)) : e.error;
        this.showErrorOverlay(`DASH Error: ${errMsg || 'Unknown'}`);
      }
    });
  }


  // ─── mpegts.js engine ─────────────────────────────────────────────────────

  async _loadMpegTs(url, loadId) {
    const mpegts = await loadMpegtsLib();
    if (loadId !== this._loadSeq || !this.videoElement) return;

    if (!mpegts.isSupported()) {
      this.showErrorOverlay('Raw .ts streams require MSE support (not available in this browser).');
      return;
    }

    this.mts = mpegts.createPlayer(
      {
        type: 'mpegts',
        url,
        isLive: true,   // treat as live — don't buffer the whole file
        hasVideo: true,
        hasAudio: true,
        cors: true,
      },
      {
        enableWorker: true,
        liveBufferLatencyChasing: false, // Keep smooth playback without chasing low latency
        fixAudioTimestampGap: true,

        // Buffer & recovery aligned with minimum buffer preference
        autoCleanupSourceBuffer: true,
        autoCleanupMaxBackwardDuration: Math.max(30, this.minBufferSeconds),
        autoCleanupMinBackwardDuration: Math.max(10, Math.round(this.minBufferSeconds * 0.5)),

        // Retry on network errors
        ioConfig: {
          fetchTimeout: 10000,
        },
      }
    );

    this.mts.attachMediaElement(this.videoElement);
    this.mts.load();

    this.mts.on(mpegts.Events.MEDIA_INFO, () => {
      console.log('[Player] mpegts MEDIA_INFO — playing');
      this.videoElement.play().catch(e => console.warn('[Player] Autoplay blocked:', e));
      this._notifyTracksChanged();
    });

    this.mts.on(mpegts.Events.STATISTICS_INFO, () => {
      this._notifyTracksChanged();
    });

    this.mts.on(mpegts.Events.ERROR, (errType, errDetail, errInfo) => {
      console.warn('[mpegts Error]', errType, errDetail, errInfo);

      if (errType === mpegts.ErrorTypes.NETWORK_ERROR) {
        this.showErrorOverlay('Stream unreachable — network error.');
        return;
      }

      if (errType === mpegts.ErrorTypes.MEDIA_ERROR) {
        // errInfo.mimeType tells us exactly which codec failed
        const failedMime = errInfo && errInfo.mimeType ? errInfo.mimeType : '';

        if (failedMime.startsWith('audio/')) {
          // Audio codec unsupported (e.g. Dolby Digital Plus / E-AC-3).
          // Video is still playing — show a soft, non-blocking banner.
          const codec = failedMime.replace('audio/mp4;codecs=', '');
          const label = codec === 'ec-3' ? 'Dolby Digital Plus (EC-3)'
            : codec === 'ac-3' ? 'Dolby Digital (AC-3)'
              : codec;
          this.showWarningBanner(
            `⚠ Audio unavailable — ${label} is not supported by this browser. Video only.`
          );
        } else {
          // Video codec or unknown — genuinely unplayable
          this.showErrorOverlay('Codec unsupported — browser cannot decode this stream.');
        }
        return;
      }
    });
  }

  // ─── Cleanup ──────────────────────────────────────────────────────────────

  _destroyAll() {
    clearTimeout(this._videoCheckTimer);
    this._videoCheckTimer = null;
    this._removedVideoCodec = null;
    this._hideWarningBanner();
    if (this.subtitleContainer) {
      this.subtitleContainer.innerHTML = '';
    }
    if (this.hls) {
      this.hls.destroy();
      this.hls = null;
    }
    if (this.mts) {
      this.mts.unload();
      this.mts.detachMediaElement();
      this.mts.destroy();
      this.mts = null;
    }
    if (this.dash) {
      this.dash.destroy();
      this.dash = null;
    }
    // Reset the video element so the old blob URL is fully released
    try {
      this.videoElement.removeAttribute('src');
      this.videoElement.load();
    } catch (e) {
      // Ignore AbortError when resetting video element
    }
  }

  // ─── Track / Quality Helpers ──────────────────────────────────────────────

  _notifyTracksChanged() {
    if (!this.onTracksChangedCallback) return;

    let activeAudioId = -1;
    let activeQualityId = -1;
    let activeSubtitleId = -1;
    let currentQuality = this.prefQuality;

    if (this.hls) {
      activeAudioId = this.hls.audioTrack;
      activeQualityId = this.hls.currentLevel;
      activeSubtitleId = typeof this.hls.subtitleTrack === 'number' ? this.hls.subtitleTrack : -1;
    } else if (this.dash) {
      try {
        const audioTracks = this.dash.getTracksFor('audio') || [];
        const curAudio = this.dash.getCurrentTrackFor('audio');
        if (curAudio) {
          activeAudioId = audioTracks.findIndex(
            (t) => t.id === curAudio.id && t.lang === curAudio.lang
          );
        }
        if (this.dash.isTextEnabled?.()) {
          const textTracks = this.dash.getTracksFor('text') || [];
          const curText = this.dash.getCurrentTrackFor('text');
          if (curText) {
            activeSubtitleId = textTracks.findIndex(
              (t) => t.id === curText.id && t.lang === curText.lang
            );
          }
        } else {
          activeSubtitleId = -1;
        }
        const autoAbr = this.dash.getSettings?.().streaming?.abr?.autoSwitchBitrate?.video;
        if (autoAbr === false) {
          const reps = this.dash.getRepresentationsByType('video') || [];
          const curRep = this.dash.getCurrentRepresentationForType('video');
          if (curRep) {
            activeQualityId = reps.findIndex((r) => r.id === curRep.id);
          }
          currentQuality = activeQualityId >= 0 ? String(activeQualityId) : 'auto';
        } else {
          activeQualityId = -1;
          currentQuality = 'auto';
        }
      } catch (_) { }
    } else if (this.videoElement?.textTracks) {
      const tracks = Array.from(this.videoElement.textTracks).filter(
        (t) => t.kind === 'subtitles' || t.kind === 'captions'
      );
      activeSubtitleId = tracks.findIndex((t) => t.mode === 'showing');
    }

    this.onTracksChangedCallback({
      audioTracks: this._getAudioTracks(),
      subtitleTracks: this._getSubtitleTracks(),
      qualities: this._getVideoQualities(),
      currentLang: this.prefLanguage,
      currentQuality,
      activeAudioId,
      activeQualityId,
      activeSubtitleId,
      playbackInfo: this._getPlaybackInfo({ includeRealtime: false }),
    });
  }

  _probeDecoder(kind, rawCodec, meta = {}) {
    if (!rawCodec || typeof navigator === 'undefined' || !navigator.mediaCapabilities?.decodingInfo) {
      return null;
    }

    const cleanCodec = String(rawCodec).trim();
    const contentType = cleanCodec.includes('/')
      ? cleanCodec
      : `${kind === 'audio' ? 'audio/mp4' : 'video/mp4'}; codecs="${cleanCodec.replace(/"/g, '')}"`;

    const cacheKey = `${kind}|${contentType}|${meta.width || 0}x${meta.height || 0}|${meta.drmActive ? 1 : 0}`;
    if (this._decoderCache.has(cacheKey)) {
      return this._decoderCache.get(cacheKey);
    }

    // Store pending marker so we don't fire duplicate probes before resolution
    this._decoderCache.set(cacheKey, null);

    const config =
      kind === 'audio'
        ? {
          type: 'media-source',
          audio: {
            contentType,
            bitrate: meta.bitrate || 128000,
            samplerate: meta.samplerate || 48000
          }
        }
        : {
          type: 'media-source',
          video: {
            contentType,
            width: meta.width || 1280,
            height: meta.height || 720,
            bitrate: meta.bitrate || 2000000,
            framerate: meta.framerate || 25
          }
        };

    navigator.mediaCapabilities
      .decodingInfo(config)
      .then((res) => {
        let label = 'SW';
        if (res?.powerEfficient) {
          label = res.smooth && ((meta.height || 0) >= 720 || (meta.framerate || 0) >= 48 || meta.drmActive)
            ? 'HW+'
            : 'HW';
        } else if (!res?.supported) {
          label = 'SW';
        }
        this._decoderCache.set(cacheKey, label);
      })
      .catch(() => {
        this._decoderCache.set(cacheKey, 'SW');
      });

    return null;
  }

  _getUnplayedBufferSeconds() {
    const v = this.videoElement;
    if (!v || !v.buffered || v.buffered.length === 0) return null;
    const cur = v.currentTime || 0;
    for (let i = 0; i < v.buffered.length; i++) {
      const start = v.buffered.start(i);
      const end = v.buffered.end(i);
      if (cur >= start - 0.5 && cur <= end + 0.5) {
        return Math.max(0, end - cur);
      }
    }
    const lastEnd = v.buffered.end(v.buffered.length - 1);
    return lastEnd > cur ? lastEnd - cur : 0;
  }

  _getMeasuredFps() {
    const q = this.videoElement?.getVideoPlaybackQuality?.();
    if (!q || typeof q.totalVideoFrames !== 'number') return null;
    const now = performance.now();
    if (this._fpsSample.time > 0) {
      const dt = (now - this._fpsSample.time) / 1000;
      const df = q.totalVideoFrames - this._fpsSample.frames;
      if (dt >= 0.45 && df >= 0) {
        const instant = df / dt;
        this._fpsSample = {
          frames: q.totalVideoFrames,
          time: now,
          fps: instant > 0 ? instant : this._fpsSample.fps
        };
      }
    } else {
      this._fpsSample = { frames: q.totalVideoFrames, time: now, fps: null };
    }
    return this._fpsSample.fps;
  }

  getLiveTelemetry(opts = {}) {
    return this._getPlaybackInfo({ includeRealtime: opts.includeRealtime !== false });
  }

  _getPlaybackInfo({ includeRealtime = true } = {}) {
    const info = {};
    let drmActive = Boolean(this.videoElement?.mediaKeys);
    let drmScheme = drmActive
      ? this.currentStreamOptions?.drm?.widevineLicenseUrl
        ? 'Widevine'
        : 'ClearKey'
      : null;

    let rawWidth = this.videoElement?.videoWidth || 0;
    let rawHeight = this.videoElement?.videoHeight || 0;
    let rawFpsNum = 0;
    let rawVideoBitrateNum = 0;
    let rawAudioBitrateNum = 0;
    let rawSampleRateNum = 0;

    // ── HLS.js source ──────────────────────────────────────────────────────
    if (this.hls) {
      const levelIdx = this.hls.currentLevel !== -1
        ? this.hls.currentLevel
        : this.hls.startLevel;
      const level = (this.hls.levels || [])[levelIdx];

      if (level) {
        rawWidth = level.width || rawWidth;
        rawHeight = level.height || rawHeight;
        if (level.width && level.height)
          info.resolution = `${level.width}×${level.height}`;
        if (level.frameRate) {
          rawFpsNum = parseFloat(level.frameRate);
          info.fps = `${rawFpsNum.toFixed(2)} fps`;
        }
        if (level.bitrate) {
          rawVideoBitrateNum = level.bitrate;
          info.videoBitrate = `${Math.round(level.bitrate / 1000)} kbps`;
        }
        if (level.videoCodec)
          info.videoCodec = level.videoCodec;
        if (level.audioCodec)
          info.audioCodec = level.audioCodec;
        if (level.details?.encrypted || level.details?.levelkeys) {
          drmActive = true;
          drmScheme = drmScheme || 'HLS-AES';
        }
      }

      if (this.hls.bandwidthEstimate) {
        info.downloadSpeed = `${Math.round(this.hls.bandwidthEstimate / 8000)} KB/s`;
      }

      // Active audio track details
      const audioTrackIdx = this.hls.audioTrack;
      const audioTrack = (this.hls.audioTracks || [])[audioTrackIdx];
      if (audioTrack) {
        if (audioTrack.samplerate) {
          rawSampleRateNum = audioTrack.samplerate;
          info.audioSampleRate = `${audioTrack.samplerate} Hz`;
        }
        if (audioTrack.lang)
          info.audioLanguage = audioTrack.lang.toUpperCase();
        if (audioTrack.audioCodec && !info.audioCodec)
          info.audioCodec = audioTrack.audioCodec;
      }
    }

    // ── mpegts.js source ───────────────────────────────────────────────────
    if (this.mts) {
      try {
        const mi = this.mts.mediaInfo;
        if (mi) {
          rawWidth = mi.width || rawWidth;
          rawHeight = mi.height || rawHeight;
          if (mi.width && mi.height)
            info.resolution = `${mi.width}×${mi.height}`;
          if (mi.fps) {
            rawFpsNum = parseFloat(mi.fps);
            info.fps = `${rawFpsNum.toFixed(2)} fps`;
          }
          if (mi.videoDataRate || mi.videoDatarate) {
            rawVideoBitrateNum = (mi.videoDataRate || mi.videoDatarate) * 1000;
            info.videoBitrate = `${Math.round((mi.videoDataRate || mi.videoDatarate))} kbps`;
          }
          if (mi.videoCodec)
            info.videoCodec = mi.videoCodec;
          if (mi.audioCodec)
            info.audioCodec = mi.audioCodec;
          if (mi.audioSampleRate) {
            rawSampleRateNum = mi.audioSampleRate;
            info.audioSampleRate = `${mi.audioSampleRate} Hz`;
          }
          if (mi.audioChannelCount)
            info.audioChannels = `${mi.audioChannelCount} ch`;
          if (mi.audioDataRate || mi.audioDatarate) {
            rawAudioBitrateNum = (mi.audioDataRate || mi.audioDatarate) * 1000;
            info.audioBitrate = `${Math.round((mi.audioDataRate || mi.audioDatarate))} kbps`;
          }
        }

        // Supplement with statistics
        const si = this.mts.statisticsInfo;
        if (si && si.speed)
          info.downloadSpeed = `${si.speed.toFixed(0)} KB/s`;
      } catch (_) { }
    }

    // ── dash.js source ─────────────────────────────────────────────────────
    if (this.dash) {
      try {
        const rep = this.dash.getCurrentRepresentationForType?.('video');
        if (rep) {
          rawWidth = rep.width || rawWidth;
          rawHeight = rep.height || rawHeight;
          if (rep.width && rep.height)
            info.resolution = `${rep.width}×${rep.height}`;
          if (rep.frameRate) {
            rawFpsNum = parseFloat(rep.frameRate);
            info.fps = `${rawFpsNum.toFixed(2)} fps`;
          }
          if (rep.bandwidth) {
            rawVideoBitrateNum = rep.bandwidth;
            info.videoBitrate = `${Math.round(rep.bandwidth / 1000)} kbps`;
          }
          if (rep.codecs)
            info.videoCodec = rep.codecs;
        }
        const audioRep = this.dash.getCurrentRepresentationForType?.('audio');
        const audioTrack = this.dash.getCurrentTrackFor?.('audio');
        if (audioRep) {
          if (audioRep.bandwidth) {
            rawAudioBitrateNum = audioRep.bandwidth;
            info.audioBitrate = `${Math.round(audioRep.bandwidth / 1000)} kbps`;
          }
          if (audioRep.codecs && !info.audioCodec)
            info.audioCodec = audioRep.codecs;
        }
        if (audioTrack) {
          if (audioTrack.lang)
            info.audioLanguage = audioTrack.lang.toUpperCase();
          if (audioTrack.codec)
            info.audioCodec = audioTrack.codec;
          if (audioTrack.audioSamplingRate || audioRep?.audioSamplingRate) {
            rawSampleRateNum = Number(audioTrack.audioSamplingRate || audioRep?.audioSamplingRate);
            if (rawSampleRateNum > 0) {
              info.audioSampleRate = `${rawSampleRateNum} Hz`;
            }
          }
          if (audioTrack.audioChannelConfiguration?.length)
            info.audioChannels = `${audioTrack.audioChannelConfiguration[0].value || 2} ch`;
        }
        const avgThroughput = this.dash.getAverageThroughput?.('video');
        if (avgThroughput) {
          info.downloadSpeed = `${Math.round(avgThroughput / 8)} KB/s`;
        }
      } catch (_) { }
    }

    // ── Native video element & real-time measurements ──────────────────────
    if (this.videoElement) {
      if (!info.resolution && this.videoElement.videoWidth && this.videoElement.videoHeight) {
        info.resolution = `${this.videoElement.videoWidth}×${this.videoElement.videoHeight}`;
      }
      if (includeRealtime || !info.fps) {
        const measuredFps = this._getMeasuredFps();
        if (measuredFps && !info.fps) {
          rawFpsNum = measuredFps;
          info.fps = `${measuredFps.toFixed(2)} fps`;
        } else if (measuredFps && includeRealtime) {
          info.liveFps = `${measuredFps.toFixed(1)} fps`;
        }
      }

      if (includeRealtime) {
        const bufSec = this._getUnplayedBufferSeconds();
        if (bufSec !== null) {
          info.bufferLength = `${bufSec.toFixed(1)} s`;
        }
      }
    }

    if (
      !drmActive &&
      ((this.currentStreamOptions?.clearkeys && Object.keys(this.currentStreamOptions.clearkeys).length > 0) ||
        this.currentStreamOptions?.drm?.widevineLicenseUrl)
    ) {
      drmActive = Boolean(this.videoElement?.mediaKeys);
    }

    info.drmStatus = drmActive ? 'Active' : 'Not Active';
    if (drmScheme) info.drmScheme = drmScheme;

    const vDec = this._probeDecoder('video', info.videoCodec, {
      width: rawWidth,
      height: rawHeight,
      bitrate: rawVideoBitrateNum,
      framerate: rawFpsNum,
      drmActive
    });
    if (vDec) info.videoDecoder = vDec;

    const aDec = this._probeDecoder('audio', info.audioCodec, {
      bitrate: rawAudioBitrateNum,
      samplerate: rawSampleRateNum,
      drmActive
    });
    if (aDec) info.audioDecoder = aDec;

    return info;
  }

  _getAudioTracks() {
    if (this.dash) {
      try {
        const list = this.dash.getTracksFor('audio') || [];
        return list.map((t, index) => ({
          id: index,
          language: t.lang || 'und',
          name: (t.labels && t.labels[0]?.text) || t.lang || `Track ${index + 1}`
        }));
      } catch (_) {
        return [];
      }
    }
    if (!this.hls) return [];
    try {
      const list = this.hls.audioTracks || [];
      return list.map((t, index) => ({
        id: index,
        language: t.lang || 'und',
        name: t.name || `Track ${index + 1}`
      }));
    } catch (err) {
      return [];
    }
  }

  _getSubtitleTracks() {
    if (this.dash) {
      try {
        const list = this.dash.getTracksFor('text') || [];
        return list.map((t, index) => ({
          id: index,
          language: t.lang || 'und',
          name: (t.labels && t.labels[0]?.text) || t.lang || `Subtitle ${index + 1}`
        }));
      } catch (_) {
        return [];
      }
    }
    if (this.hls) {
      try {
        const list = this.hls.subtitleTracks || [];
        return list.map((t, index) => ({
          id: index,
          language: t.lang || 'und',
          name: t.name || t.lang || `Subtitle ${index + 1}`
        }));
      } catch (_) {
        return [];
      }
    }
    if (this.videoElement?.textTracks) {
      const tracks = Array.from(this.videoElement.textTracks).filter(
        (t) => t.kind === 'subtitles' || t.kind === 'captions'
      );
      return tracks.map((t, index) => ({
        id: index,
        language: t.language || 'und',
        name: t.label || t.language || `Subtitle ${index + 1}`
      }));
    }
    return [];
  }

  _getVideoQualities() {
    if (this.dash) {
      try {
        const list = this.dash.getRepresentationsByType('video') || [];
        const heightCounts = new Map();
        for (const rep of list) {
          if (rep.height) {
            heightCounts.set(rep.height, (heightCounts.get(rep.height) || 0) + 1);
          }
        }
        return list
          .map((rep, index) => {
            const kbps = rep.bandwidth ? `${Math.round(rep.bandwidth / 1000)} kbps` : '';
            const resText = rep.width && rep.height ? `${rep.width}×${rep.height}` : rep.height ? `${rep.height}p` : '';
            const duplicateHeight = rep.height && (heightCounts.get(rep.height) || 0) > 1;
            const name = resText
              ? duplicateHeight && kbps
                ? `${rep.height}p · ${kbps}`
                : `${rep.height}p${rep.width ? ` (${resText})` : ''}`
              : kbps || `Quality ${index + 1}`;
            return {
              id: index,
              height: rep.height,
              bandwidth: rep.bandwidth || 0,
              name
            };
          })
          .sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bandwidth || 0) - (a.bandwidth || 0));
      } catch (_) {
        return [];
      }
    }
    if (!this.hls) return [];
    try {
      const list = this.hls.levels || [];
      return list
        .map((l, index) => ({
          id: index,
          height: l.height,
          bandwidth: l.bitrate || 0,
          name: l.height
            ? `${l.height}p${l.width ? ` (${l.width}×${l.height})` : ''}`
            : l.bitrate
              ? `${Math.round(l.bitrate / 1000)} kbps`
              : `Quality ${index + 1}`
        }))
        .sort((a, b) => {
          if (a.height && b.height && a.height !== b.height) {
            return b.height - a.height;
          }
          if (b.bandwidth !== a.bandwidth) {
            return b.bandwidth - a.bandwidth;
          }
          return b.id - a.id;
        });
    } catch (err) {
      return [];
    }
  }

  // ─── Public API ───────────────────────────────────────────────────────────

  setSubtitleTrack(trackIdOrOff) {
    const isOff =
      trackIdOrOff === 'off' ||
      trackIdOrOff === -1 ||
      trackIdOrOff === '-1' ||
      trackIdOrOff === null ||
      trackIdOrOff === undefined;
    const idx = isOff ? -1 : parseInt(trackIdOrOff, 10);

    if (this.dash) {
      try {
        if (idx < 0 || Number.isNaN(idx)) {
          this.dash.enableText(false);
        } else {
          this.dash.enableText(true);
          this.dash.setTextTrack(idx);
        }
      } catch (_) {}
      this._notifyTracksChanged();
      return;
    }

    if (this.hls) {
      try {
        if (idx < 0 || Number.isNaN(idx)) {
          this.hls.subtitleTrack = -1;
          this.hls.subtitleDisplay = false;
        } else {
          this.hls.subtitleDisplay = true;
          this.hls.subtitleTrack = idx;
        }
      } catch (_) {}
      this._notifyTracksChanged();
      return;
    }

    if (this.videoElement?.textTracks) {
      const tracks = Array.from(this.videoElement.textTracks).filter(
        (t) => t.kind === 'subtitles' || t.kind === 'captions'
      );
      tracks.forEach((t, i) => {
        t.mode = i === idx ? 'showing' : 'disabled';
      });
      this._notifyTracksChanged();
    }
  }

  setMinimumBuffer(seconds) {
    const next = clampMinBufferSeconds(seconds);
    this.minBufferSeconds = next;
    try {
      localStorage.setItem(MIN_BUFFER_KEY, String(next));
    } catch {
      // Ignore storage errors
    }

    if (this.hls) {
      this.hls.config.maxBufferLength = Math.max(next + 15, 30);
      this.hls.config.maxMaxBufferLength = Math.max(next * 2, 90);
      this.hls.config.liveSyncDuration = next + 4;
      this.hls.config.liveMaxLatencyDuration = Math.max(next + 20, Math.round(next * 1.6));
    }

    if (this.dash) {
      try {
        this.dash.updateSettings({
          streaming: {
            timeShiftBuffer: {
              calcFromSegmentTimeline: true,
              fallbackToSegmentTimeline: true
            },
            delay: {
              liveDelay: next,
              useSuggestedPresentationDelay: false
            },
            buffer: {
              initialBufferLevel: Math.min(next, 20),
              bufferTimeDefault: Math.max(next + 5, 20),
              bufferTimeAtTopQuality: Math.max(next + 15, 35),
              bufferTimeAtTopQualityLongForm: Math.max(next + 30, 60),
              bufferToKeep: Math.max(20, Math.round(next * 0.5))
            }
          }
        });
      } catch (_) { }
    }

    return next;
  }

  setAudioLanguage(languageOrId) {
    if (this.dash) {
      try {
        const tracks = this.dash.getTracksFor('audio') || [];
        const idx = parseInt(languageOrId, 10);
        const target =
          !isNaN(idx) && idx >= 0 && idx < tracks.length
            ? tracks[idx]
            : tracks.find((t) => (t.lang || 'und') === languageOrId);
        if (target) {
          this.dash.setCurrentTrack(target);
          if (target.lang) {
            this.prefLanguage = target.lang;
            localStorage.setItem('player-pref-lang', this.prefLanguage);
          }
          this._notifyTracksChanged();
        }
      } catch (_) { }
      return;
    }
    if (!this.hls) return;
    const trackIndex = parseInt(languageOrId, 10);
    if (!isNaN(trackIndex) && trackIndex >= 0 && trackIndex < this.hls.audioTracks.length) {
      this.hls.audioTrack = trackIndex;
      const target = this.hls.audioTracks[trackIndex];
      if (target && target.lang) {
        this.prefLanguage = target.lang;
        localStorage.setItem('player-pref-lang', this.prefLanguage);
      }
    } else {
      this.prefLanguage = languageOrId;
      localStorage.setItem('player-pref-lang', languageOrId);
      const foundIdx = (this.hls.audioTracks || []).findIndex(t => (t.lang || 'und') === languageOrId);
      if (foundIdx !== -1) {
        this.hls.audioTrack = foundIdx;
      }
    }
    this._notifyTracksChanged();
  }

  setVideoQuality(qualityIdOrHeight) {
    if (this.dash) {
      try {
        if (qualityIdOrHeight === 'auto') {
          this.prefQuality = 'auto';
          localStorage.setItem('player-pref-quality', 'auto');
          this.dash.updateSettings({
            streaming: { abr: { autoSwitchBitrate: { video: true } } }
          });
          this._notifyTracksChanged();
          return;
        }
        const reps = this.dash.getRepresentationsByType('video') || [];
        const idx = parseInt(qualityIdOrHeight, 10);
        const target = !isNaN(idx) && idx >= 0 && idx < reps.length ? reps[idx] : null;
        if (target) {
          this.dash.updateSettings({
            streaming: { abr: { autoSwitchBitrate: { video: false } } }
          });
          this.dash.setRepresentationForTypeById('video', target.id, true);
          if (target.height) {
            this.prefQuality = String(target.height);
            localStorage.setItem('player-pref-quality', this.prefQuality);
          }
          this._notifyTracksChanged();
        }
      } catch (_) { }
      return;
    }
    if (!this.hls) return;
    if (qualityIdOrHeight === 'auto') {
      this.prefQuality = 'auto';
      localStorage.setItem('player-pref-quality', 'auto');
      this.hls.currentLevel = -1;
      return;
    }

    const levelIndex = parseInt(qualityIdOrHeight, 10);
    if (!isNaN(levelIndex) && levelIndex >= 0 && levelIndex < this.hls.levels.length) {
      this.hls.currentLevel = levelIndex;
      const target = this.hls.levels[levelIndex];
      if (target && target.height) {
        this.prefQuality = target.height.toString();
        localStorage.setItem('player-pref-quality', this.prefQuality);
      }
    } else {
      const hStr = qualityIdOrHeight.toString();
      this.prefQuality = hStr;
      localStorage.setItem('player-pref-quality', hStr);
      const targetHeight = parseInt(hStr, 10);
      const foundIdx = (this.hls.levels || []).findIndex(l => l.height === targetHeight);
      this.hls.currentLevel = foundIdx !== -1 ? foundIdx : -1;
    }
    this._notifyTracksChanged();
  }

  _applyPersistedQuality() {
    if (!this.hls) return;
    if (this.prefQuality === 'auto') {
      this.hls.currentLevel = -1;
    } else {
      const targetHeight = parseInt(this.prefQuality, 10);
      const idx = (this.hls.levels || []).findIndex(l => l.height === targetHeight);
      this.hls.currentLevel = idx !== -1 ? idx : -1;
    }
  }

  _applyPersistedAudio() {
    if (!this.hls) return;
    const pref = this.prefLanguage;
    if (pref && pref !== 'und') {
      const idx = (this.hls.audioTracks || []).findIndex(t => (t.lang || 'und') === pref);
      if (idx !== -1) {
        this.hls.audioTrack = idx;
      }
    }
  }

  // ─── Error Messages ───────────────────────────────────────────────────────

  _hlsErrorMessage(data, HlsLib = _hlsMod) {
    const ErrorDetails = HlsLib?.ErrorDetails || {};
    const map = {
      [ErrorDetails.MANIFEST_LOAD_ERROR]: 'Stream unreachable — manifest failed to load.',
      [ErrorDetails.MANIFEST_LOAD_TIMEOUT]: 'Stream timed out — server not responding.',
      [ErrorDetails.MANIFEST_PARSING_ERROR]: 'Invalid stream — manifest could not be parsed.',
      [ErrorDetails.LEVEL_LOAD_ERROR]: 'Stream error — quality level unavailable.',
      [ErrorDetails.FRAG_LOAD_ERROR]: 'Stream error — segment failed to load.',
      [ErrorDetails.BUFFER_INCOMPATIBLE_CODECS_ERROR]: 'Codec unsupported — browser cannot decode this stream.',
    };
    return map[data.details] || `Stream error: ${data.details}`;
  }

  // ─── Overlay ──────────────────────────────────────────────────────────────

  showErrorOverlay(message) {
    console.error('[Player Error]:', message);
  }

  hideErrorOverlay() {
    console.log('[Player] Hiding error overlay (suppressed)');
  }

  showWarningBanner(message) {
    console.warn('[Player Warning]:', message);
    this.onWarningCallback?.(message || '');
  }

  _hideWarningBanner() {
    this.onWarningCallback?.('');
  }
}
