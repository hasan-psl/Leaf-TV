import { memo, useCallback, useEffect, useRef, useState } from 'react';

function formatClock(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00';
  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const mins = Math.floor((whole % 3600) / 60);
  const secs = whole % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * Custom player overlay replacing native browser video controls so live
 * dynamic streams display clean relative "Elapsed <seekbar> Buffered" times
 * instead of raw multi-thousand-hour epoch offsets.
 */
function VideoControls({ containerRef, activeChannelKey }) {
  const [paused, setPaused] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [seeking, setSeeking] = useState(false);

  const [timeline, setTimeline] = useState({
    elapsedText: '00:00',
    bufferedText: '00:00',
    min: 0,
    max: 1,
    value: 0,
    behindLive: false
  });

  const originRef = useRef(null);
  const channelLoadAtRef = useRef(Date.now());
  const hideTimerRef = useRef(null);
  const seekingRef = useRef(false);
  seekingRef.current = seeking;

  const resetAutoHide = useCallback(() => {
    setVisible(true);
    clearTimeout(hideTimerRef.current);
    const video = document.getElementById('video');
    if (video && !video.paused) {
      hideTimerRef.current = setTimeout(() => setVisible(false), 2600);
    }
  }, []);

  // Reset origin anchor whenever the channel changes
  useEffect(() => {
    originRef.current = null;
    channelLoadAtRef.current = Date.now();
    setTimeline({
      elapsedText: '00:00',
      bufferedText: '00:00',
      min: 0,
      max: 1,
      value: 0,
      behindLive: false
    });
    resetAutoHide();
  }, [activeChannelKey, resetAutoHide]);

  useEffect(() => {
    const video = document.getElementById('video');
    if (!video) return undefined;

    const syncTimeline = () => {
      if (seekingRef.current) return;

      const cur = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      const buffered = video.buffered;
      let bufStart = cur;
      let bufEnd = cur;

      if (buffered && buffered.length > 0) {
        bufStart = buffered.start(0);
        bufEnd = buffered.end(buffered.length - 1);
        for (let i = 0; i < buffered.length; i++) {
          const s = buffered.start(i);
          const e = buffered.end(i);
          if (cur >= s - 0.5 && cur <= e + 0.5) {
            bufStart = s;
            bufEnd = e;
            break;
          }
        }
      }

      // Wait until video has current frame data (past initial DASH live-edge seek)
      // before locking the relative 00:00 anchor for huge epoch timelines.
      const ready = video.readyState >= 2;
      if (originRef.current === null && ready) {
        originRef.current = cur >= 120 || bufStart >= 120 ? cur : 0;
      }

      if (originRef.current !== null && ready) {
        // If player performs an initial live-edge jump right after load, re-anchor cleanly.
        if (cur - originRef.current > 60 && Date.now() - channelLoadAtRef.current < 8000) {
          originRef.current = cur;
        } else if (cur < originRef.current && originRef.current > 0) {
          originRef.current = cur;
        }
      }

      const effectiveOrigin = originRef.current ?? cur;
      const elapsedSec = originRef.current === null ? 0 : Math.max(0, cur - effectiveOrigin);
      const bufferedSec =
        originRef.current === null
          ? 0
          : Math.max(elapsedSec, bufEnd - effectiveOrigin);
      const min = buffered && buffered.length > 0 ? Math.max(bufStart, effectiveOrigin) : effectiveOrigin;
      const max = Math.max(min + 0.1, bufEnd, cur);
      const liveEdge = buffered && buffered.length > 0 ? buffered.end(buffered.length - 1) : bufEnd;
      const behindLive = ready && liveEdge - cur > 6;

      setTimeline({
        elapsedText: formatClock(elapsedSec),
        bufferedText: formatClock(bufferedSec),
        min,
        max,
        value: Math.min(max, Math.max(min, cur)),
        behindLive
      });
    };

    const syncPlayState = () => {
      setPaused(video.paused);
      setMuted(video.muted);
      setVolume(video.volume);
      if (video.paused) {
        clearTimeout(hideTimerRef.current);
        setVisible(true);
      } else {
        resetAutoHide();
      }
    };

    const onVolumeChange = () => {
      setMuted(video.muted);
      setVolume(video.volume);
    };

    const onFsChange = () => {
      const container = containerRef?.current;
      setIsFullscreen(
        Boolean(
          document.fullscreenElement &&
            (document.fullscreenElement === container || document.fullscreenElement === video)
        )
      );
    };

    video.addEventListener('timeupdate', syncTimeline);
    video.addEventListener('progress', syncTimeline);
    video.addEventListener('loadedmetadata', syncTimeline);
    video.addEventListener('play', syncPlayState);
    video.addEventListener('playing', syncPlayState);
    video.addEventListener('pause', syncPlayState);
    video.addEventListener('volumechange', onVolumeChange);
    document.addEventListener('fullscreenchange', onFsChange);

    syncPlayState();
    syncTimeline();

    // Smooth 300ms refresh while playing so buffered/elapsed tick smoothly
    const interval = setInterval(() => {
      if (!video.paused) syncTimeline();
    }, 300);

    return () => {
      clearInterval(interval);
      clearTimeout(hideTimerRef.current);
      video.removeEventListener('timeupdate', syncTimeline);
      video.removeEventListener('progress', syncTimeline);
      video.removeEventListener('loadedmetadata', syncTimeline);
      video.removeEventListener('play', syncPlayState);
      video.removeEventListener('playing', syncPlayState);
      video.removeEventListener('pause', syncPlayState);
      video.removeEventListener('volumechange', onVolumeChange);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [containerRef, resetAutoHide]);

  const togglePlay = useCallback(() => {
    const video = document.getElementById('video');
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    resetAutoHide();
  }, [resetAutoHide]);

  const toggleMute = useCallback(() => {
    const video = document.getElementById('video');
    if (!video) return;
    video.muted = !video.muted;
    resetAutoHide();
  }, [resetAutoHide]);

  const handleVolumeChange = useCallback(
    e => {
      const val = parseFloat(e.target.value);
      const video = document.getElementById('video');
      if (!video) return;
      video.volume = val;
      if (val > 0 && video.muted) video.muted = false;
      resetAutoHide();
    },
    [resetAutoHide]
  );

  const handleSeekInput = useCallback(
    e => {
      const nextVal = parseFloat(e.target.value);
      const video = document.getElementById('video');
      if (!video || !Number.isFinite(nextVal)) return;
      const origin = originRef.current ?? timeline.min;
      const elapsedSec = Math.max(0, nextVal - origin);
      const bufferedSec = Math.max(elapsedSec, timeline.max - origin);
      setTimeline(prev => ({
        ...prev,
        value: nextVal,
        elapsedText: formatClock(elapsedSec),
        bufferedText: formatClock(bufferedSec)
      }));
      video.currentTime = nextVal;
      resetAutoHide();
    },
    [resetAutoHide, timeline.max, timeline.min]
  );

  const handleJumpLive = useCallback(() => {
    const video = document.getElementById('video');
    if (!video) return;
    const buffered = video.buffered;
    if (buffered && buffered.length > 0) {
      const end = buffered.end(buffered.length - 1);
      video.currentTime = Math.max(buffered.start(0), end - 1.5);
    }
    if (video.paused) video.play().catch(() => {});
    resetAutoHide();
  }, [resetAutoHide]);

  const toggleFullscreen = useCallback(() => {
    const target = containerRef?.current || document.getElementById('video');
    if (!target) return;
    if (!document.fullscreenElement) {
      target.requestFullscreen?.() || target.webkitRequestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
    resetAutoHide();
  }, [containerRef, resetAutoHide]);

  const progressPct =
    timeline.max > timeline.min
      ? Math.min(100, Math.max(0, ((timeline.value - timeline.min) / (timeline.max - timeline.min)) * 100))
      : 0;

  return (
    <div
      className={`video-controls-layer ${visible ? 'is-visible' : ''}`}
      onMouseMove={resetAutoHide}
      onTouchStart={resetAutoHide}
    >
      {/* Clickable video stage for play/pause & double-click fullscreen */}
      <div
        className="video-click-surface"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
      />

      <div
        className="video-controls-bar"
        onClick={e => e.stopPropagation()}
      >
        <button
          type="button"
          className="vc-btn"
          aria-label={paused ? 'Play' : 'Pause'}
          onClick={togglePlay}
        >
          {paused ? '▶' : '❚❚'}
        </button>

        <div className="vc-seek-group">
          <span className="vc-time vc-time-elapsed" title="Elapsed time">
            {timeline.elapsedText}
          </span>
          <div className="vc-seek-wrap">
            <input
              type="range"
              className="vc-seek-slider"
              aria-label="Seek timeline"
              min={timeline.min}
              max={timeline.max}
              step="0.1"
              value={timeline.value}
              style={{ '--seek-pct': `${progressPct}%` }}
              onPointerDown={() => setSeeking(true)}
              onPointerUp={() => setSeeking(false)}
              onPointerCancel={() => setSeeking(false)}
              onBlur={() => setSeeking(false)}
              onChange={handleSeekInput}
            />
          </div>
          <span className="vc-time vc-time-buffered" title="Buffered time">
            {timeline.bufferedText}
          </span>
        </div>

        {timeline.behindLive && (
          <button
            type="button"
            className="vc-live-jump"
            onClick={handleJumpLive}
            title="Jump to live edge"
          >
            ● LIVE
          </button>
        )}

        <div className="vc-volume-group">
          <button
            type="button"
            className="vc-btn"
            aria-label={muted || volume === 0 ? 'Unmute' : 'Mute'}
            onClick={toggleMute}
          >
            {muted || volume === 0 ? '🔇' : volume < 0.5 ? '🔉' : '🔊'}
          </button>
          <input
            type="range"
            className="vc-volume-slider"
            aria-label="Volume"
            min="0"
            max="1"
            step="0.05"
            value={muted ? 0 : volume}
            onChange={handleVolumeChange}
          />
        </div>

        <button
          type="button"
          className="vc-btn"
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={toggleFullscreen}
        >
          {isFullscreen ? '🗗' : '⛶'}
        </button>
      </div>
    </div>
  );
}

export default memo(VideoControls);
