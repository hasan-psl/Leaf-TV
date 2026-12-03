import { memo } from 'react';
import GlassSurface from './GlassSurface';
import ChannelLogo from './ChannelLogo';

const UNRECOGNIZED_LANG_CODES = new Set([
  '',
  'und',
  'unknown',
  'default',
  'mul',
  'mis',
  'zxx',
  'qaa'
]);

const EXTRA_LANG_MAP = {
  eng: 'English',
  por: 'Portuguese',
  spa: 'Spanish',
  fra: 'French',
  fre: 'French',
  deu: 'German',
  ger: 'German',
  ita: 'Italian',
  rus: 'Russian',
  ara: 'Arabic',
  ben: 'Bengali',
  hin: 'Hindi',
  urd: 'Urdu',
  jpn: 'Japanese',
  kor: 'Korean',
  zho: 'Chinese',
  chi: 'Chinese',
  tur: 'Turkish',
  nld: 'Dutch',
  dut: 'Dutch',
  pol: 'Polish',
  tha: 'Thai',
  ind: 'Indonesian',
  msa: 'Malay',
  may: 'Malay',
  vie: 'Vietnamese'
};

let displayNamesInstance = null;
function getLangDisplayNames() {
  if (displayNamesInstance === null && typeof Intl !== 'undefined' && Intl.DisplayNames) {
    try {
      displayNamesInstance = new Intl.DisplayNames(['en'], { type: 'language' });
    } catch {
      displayNamesInstance = undefined;
    }
  }
  return displayNamesInstance;
}

export function formatShortCodec(rawCodec, kind = 'video') {
  if (!rawCodec) return '—';
  let token = String(rawCodec).trim();

  const codecsMatch = token.match(/codecs\s*=\s*["']?([^"';]+)/i);
  if (codecsMatch) {
    token = codecsMatch[1].trim();
  } else if (token.includes('/')) {
    token = token.split('/').pop().trim();
  }
  if (token.includes(',')) {
    token = token.split(',')[0].trim();
  }

  const lower = token.toLowerCase();
  if (kind === 'video') {
    if (lower.startsWith('avc1') || lower.startsWith('avc3')) return 'avc1';
    if (lower === 'h264' || lower === 'h.264') return 'h264';
    if (lower.startsWith('hev1') || lower.startsWith('hvc1') || lower === 'hevc' || lower === 'h265') return 'hevc';
    if (lower.startsWith('vp09') || lower === 'vp9') return 'vp9';
    if (lower.startsWith('vp08') || lower === 'vp8') return 'vp8';
    if (lower.startsWith('av01') || lower === 'av1') return 'av1';
  } else {
    if (lower.startsWith('mp4a.40')) return 'aac';
    if (lower.startsWith('mp4a')) return 'm4a';
    if (lower === 'ec-3' || lower === 'ec3') return 'ec3';
    if (lower === 'ac-3' || lower === 'ac3') return 'ac3';
    if (lower.startsWith('opus')) return 'opus';
    if (lower.startsWith('flac')) return 'flac';
    if (lower.startsWith('vorbis')) return 'vorbis';
    if (lower.startsWith('mp3') || lower === 'mp4a.6b') return 'mp3';
  }

  return lower.split('.')[0] || token;
}

export function resolveLanguageName(rawCode) {
  if (!rawCode) return null;
  const cleaned = String(rawCode).trim().toLowerCase();
  if (!cleaned || UNRECOGNIZED_LANG_CODES.has(cleaned) || /^track\s*\d+$/i.test(cleaned)) {
    return null;
  }

  const base = cleaned.split(/[-_]/)[0];
  if (UNRECOGNIZED_LANG_CODES.has(base)) return null;
  if (EXTRA_LANG_MAP[base]) return EXTRA_LANG_MAP[base];

  if (/^[a-z]{2,3}$/.test(base)) {
    const dn = getLangDisplayNames();
    try {
      const resolved = dn?.of(base);
      if (resolved && resolved.toLowerCase() !== base && !/unknown/i.test(resolved)) {
        return resolved;
      }
    } catch {
      // Ignore unrecognized ISO tag
    }
  }
  return null;
}

export function formatAudioTrackLabel(track, index = 0, totalTracks = 1) {
  const fromLang = resolveLanguageName(track?.language);
  const fromName = resolveLanguageName(track?.name);
  const resolved = fromLang || fromName;

  if (resolved) {
    if (
      track?.name &&
      track.name.trim() &&
      track.name.trim().toLowerCase() !== String(track.language || '').trim().toLowerCase() &&
      track.name.trim().toLowerCase() !== resolved.toLowerCase() &&
      !/^track\s*\d+$/i.test(track.name.trim())
    ) {
      return `${resolved} (${track.name.trim()})`;
    }
    return resolved;
  }

  if (totalTracks <= 1) {
    return 'Default Track';
  }

  const rawName = track?.name && String(track.name).trim();
  return rawName || `Track ${index + 1}`;
}

/**
 * Horizontal liquid glass "Now Playing" telemetry bar docked beneath the video player.
 */
function NowPlayingBar({
  activeChannel,
  isFavorite,
  onToggleFavorite,
  playbackInfo,
  audioTracks = [],
  activeAudioId = -1,
  onOpenCardNav,
  ecoMode,
  isTouchDevice = false
}) {
  const resolution = playbackInfo?.resolution || '—';
  const fps = playbackInfo?.fps
    ? playbackInfo.fps.replace(/\s*fps$/i, '')
    : '—';
  const bitrate = playbackInfo?.videoBitrate
    ? playbackInfo.videoBitrate.replace(/\s*kbps$/i, ' kbps')
    : '—';

  const shortVideo = formatShortCodec(playbackInfo?.videoCodec, 'video');
  const shortAudio = formatShortCodec(playbackInfo?.audioCodec, 'audio');

  const activeTrackIdx = audioTracks.findIndex(t => t.id === activeAudioId);
  const currentTrack =
    activeTrackIdx >= 0
      ? audioTracks[activeTrackIdx]
      : audioTracks[0] || { language: playbackInfo?.audioLanguage, name: '' };
  const langLabel = formatAudioTrackLabel(
    currentTrack,
    activeTrackIdx >= 0 ? activeTrackIdx : 0,
    Math.max(1, audioTracks.length)
  );

  return (
    <section
      className="now-playing-bar-wrap"
      aria-label="Now Playing"
    >
      <GlassSurface
        width="100%"
        height="auto"
        borderRadius={20}
        borderWidth={0.05}
        blur={10}
        displace={0}
        distortionScale={-130}
        redOffset={0}
        greenOffset={8}
        blueOffset={16}
        backgroundOpacity={0.14}
        saturation={1.2}
        refraction={!ecoMode && !isTouchDevice}
        className={`panel-glass-surface now-playing-bar-glass ${isFavorite ? 'is-favorite' : ''}`}
      >
        <div className="now-playing-bar">
          {/* Left: Channel identity */}
          <div className="now-playing-bar-channel">
            <ChannelLogo
              src={activeChannel?.logo}
              title={activeChannel?.title || 'TV'}
              size={42}
              className="now-playing-logo"
            />
            <div className="now-playing-bar-meta">
              <div className="now-playing-bar-eyebrow">
                <span className={`status-pill ${activeChannel ? 'live' : ''}`}>
                  {activeChannel ? '● LIVE' : 'IDLE'}
                </span>
                <span className="now-playing-label">Now Playing</span>
                {activeChannel?.category && (
                  <span id="info-category" className="now-playing-cat-pill">
                    {activeChannel.category}
                  </span>
                )}
              </div>
              <div id="info-title" className="now-playing-bar-title">
                {activeChannel ? activeChannel.title : 'Select a channel'}
              </div>
            </div>
            {activeChannel && (
              <button
                type="button"
                className={`hero-fav-btn ${isFavorite ? 'favorited' : ''}`}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorite}
                onClick={() => onToggleFavorite(activeChannel)}
              >
                {isFavorite ? '♥' : '♡'}
              </button>
            )}
          </div>

          {/* Right: Live telemetry + CardNav triggers */}
          <div className="now-playing-bar-telemetry" id="playback-info-section">
            <div className="bar-primary-stats">
              <button
                type="button"
                className="telemetry-stat-pill bar-stat-pill bar-clickable-pill"
                onClick={() => onOpenCardNav?.('resolution')}
                title="View supported resolutions"
              >
                <span className="telemetry-stat-label">RES ▾</span>
                <span className="telemetry-stat-value">{resolution}</span>
              </button>

              <div className="telemetry-stat-pill bar-stat-pill">
                <span className="telemetry-stat-label">FPS</span>
                <span className="telemetry-stat-value">{fps}</span>
              </div>

              <div className="telemetry-stat-pill bar-stat-pill">
                <span className="telemetry-stat-label">BITRATE</span>
                <span className="telemetry-stat-value">{bitrate}</span>
              </div>

              <button
                type="button"
                className="bar-codec-stack bar-clickable-pill"
                onClick={() => onOpenCardNav?.('media')}
                title="Inspect Video & Audio codecs, decoder, DRM and live buffer"
              >
                <span className="bar-codec-line">
                  <span className="bar-codec-key">Video:</span>{' '}
                  <span className="bar-codec-val">{shortVideo}</span>
                </span>
                <span className="bar-codec-line">
                  <span className="bar-codec-key">Audio:</span>{' '}
                  <span className="bar-codec-val">{shortAudio}</span>
                </span>
              </button>

              <button
                type="button"
                className="telemetry-stat-pill bar-stat-pill bar-lang-pill bar-clickable-pill"
                onClick={() => onOpenCardNav?.('language')}
                title="View supported audio language tracks"
              >
                <span className="telemetry-stat-label">LANG ▾</span>
                <span className="telemetry-stat-value">{langLabel}</span>
              </button>
            </div>
          </div>
        </div>
      </GlassSurface>
    </section>
  );
}

export default memo(NowPlayingBar);
