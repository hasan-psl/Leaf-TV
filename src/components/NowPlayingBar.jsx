import { memo } from 'react';
import GlassSurface from './GlassSurface';
import ChannelLogo from './ChannelLogo';

const EXTRA_FIELDS = [
  ['videoCodec', 'Video'],
  ['audioCodec', 'Audio'],
  ['audioChannels', 'Ch'],
  ['audioSampleRate', 'Sample'],
  ['audioBitrate', 'A-Rate'],
  ['audioLanguage', 'Lang'],
  ['downloadSpeed', 'Speed']
];

/**
 * Horizontal liquid glass "Now Playing" telemetry bar docked beneath the video player.
 */
function NowPlayingBar({
  activeChannel,
  isFavorite,
  onToggleFavorite,
  playbackInfo,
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

  const extraChips = EXTRA_FIELDS.filter(([key]) => Boolean(playbackInfo?.[key]));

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

          {/* Right: Live telemetry */}
          <div className="now-playing-bar-telemetry" id="playback-info-section">
            <div className="bar-primary-stats">
              <div className="telemetry-stat-pill bar-stat-pill">
                <span className="telemetry-stat-label">RES</span>
                <span className="telemetry-stat-value">{resolution}</span>
              </div>
              <div className="telemetry-stat-pill bar-stat-pill">
                <span className="telemetry-stat-label">FPS</span>
                <span className="telemetry-stat-value">{fps}</span>
              </div>
              <div className="telemetry-stat-pill bar-stat-pill">
                <span className="telemetry-stat-label">BITRATE</span>
                <span className="telemetry-stat-value">{bitrate}</span>
              </div>
            </div>

            {extraChips.length > 0 && (
              <div className="bar-extra-stats" id="playback-info-grid">
                {extraChips.map(([key, label]) => (
                  <div className="bar-extra-chip" key={key}>
                    <span className="bar-extra-label">{label}</span>
                    <span className="bar-extra-value">{playbackInfo[key]}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </GlassSurface>
    </section>
  );
}

export default memo(NowPlayingBar);
