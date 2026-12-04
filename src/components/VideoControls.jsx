import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatAudioTrackLabel } from './NowPlayingBar';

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

const SPEED_OPTIONS = [
  { value: '0.5', label: '0.5×' },
  { value: '1', label: 'Normal' },
  { value: '1.5', label: '1.5×' },
  { value: '2', label: '2×' }
];

const LiquidGlassChrome = memo(function LiquidGlassChrome({
  children,
  className = '',
  onClick,
  title,
  ariaLabel,
  role = 'button',
  ...rest
}) {
  return (
    <div
      role={role}
      tabIndex={role === 'button' ? 0 : undefined}
      className={`lg-wrapper ${className}`}
      onClick={onClick}
      onKeyDown={
        role === 'button' && onClick
          ? e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick(e);
              }
            }
          : undefined
      }
      title={title}
      aria-label={ariaLabel}
      {...rest}
    >
      <div className="lg-effect" />
      <div className="lg-shine" />
      <div className="lg-constant" />
      <div className="lg-content">{children}</div>
    </div>
  );
});

const LiquidGlassDefs = memo(function LiquidGlassDefs() {
  return (
    <svg className="lg-svg-defs" aria-hidden="true" focusable="false">
      <filter id="lg-glass-distortion" x="0%" y="0%" width="100%" height="100%" filterUnits="objectBoundingBox">
        <feTurbulence type="fractalNoise" baseFrequency="0.01 0.01" numOctaves="1" seed="5" result="turbulence" />
        <feComponentTransfer in="turbulence" result="mapped">
          <feFuncR type="gamma" amplitude="1" exponent="10" offset="0.5" />
          <feFuncG type="gamma" amplitude="0" exponent="1" offset="0" />
          <feFuncB type="gamma" amplitude="1" exponent="1" offset="0.5" />
        </feComponentTransfer>
        <feGaussianBlur in="turbulence" stdDeviation="3" result="softMap" />
        <feDisplacementMap in="SourceGraphic" in2="softMap" scale="110" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
});

/**
 * Liquid Glass UI Video Player overlay inspired by b4-behroz/Liquid-Glass-UI-Video-Player,
 * adapted for live HLS/DASH/MPEG-TS streams with relative Elapsed/Buffered timekeeping.
 */
function VideoControls({
  containerRef,
  activeChannelKey,
  qualities = [],
  currentQuality = 'auto',
  activeQualityId = -1,
  onSelectQuality,
  subtitleTracks = [],
  activeSubtitleId = -1,
  onSelectSubtitle,
  warningMessage = '',
  onDismissWarning,
  onMountSubtitleContainer
}) {
  const [paused, setPaused] = useState(true);
  const [buffering, setBuffering] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [visible, setVisible] = useState(true);
  const [volumeTrayOpen, setVolumeTrayOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openSelect, setOpenSelect] = useState(null); // 'quality' | 'subtitle' | 'speed' | null
  const [playbackSpeed, setPlaybackSpeed] = useState('1');
  const [hoverPreview, setHoverPreview] = useState({ visible: false, pct: 0, text: '00:00' });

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
  const lastActivityRef = useRef(0);
  const seekingRef = useRef(false);
  const draggingVolRef = useRef(false);
  const visibleRef = useRef(visible);
  const settingsOpenRef = useRef(settingsOpen);
  const syncTimelineRef = useRef(null);
  const progressBarRef = useRef(null);
  const volSliderRef = useRef(null);
  const settingsPanelRef = useRef(null);
  const settingsBtnRef = useRef(null);
  const subtitleContainerRef = useRef(null);

  useEffect(() => {
    onMountSubtitleContainer?.(subtitleContainerRef.current);
  }, [onMountSubtitleContainer]);

  visibleRef.current = visible;
  settingsOpenRef.current = settingsOpen;

  const scheduleAutoHide = useCallback((delayMs = 2500) => {
    clearTimeout(hideTimerRef.current);
    const video = document.getElementById('video');
    if (video && !video.paused && !settingsOpenRef.current) {
      hideTimerRef.current = setTimeout(() => {
        if (!seekingRef.current && !draggingVolRef.current && !settingsOpenRef.current) {
          visibleRef.current = false;
          setVisible(false);
          setVolumeTrayOpen(false);
          setHoverPreview(prev => (prev.visible ? { ...prev, visible: false } : prev));
        }
      }, delayMs);
    }
  }, []);

  const resetAutoHide = useCallback(() => {
    const now = performance.now();
    const wasHidden = !visibleRef.current;
    if (!wasHidden && now - lastActivityRef.current < 150) {
      return;
    }
    lastActivityRef.current = now;
    if (wasHidden) {
      visibleRef.current = true;
      setVisible(true);
      syncTimelineRef.current?.(true);
    }
    scheduleAutoHide(2500);
  }, [scheduleAutoHide]);

  // Restart auto-hide timer when Settings panel is closed
  useEffect(() => {
    if (!settingsOpen) {
      scheduleAutoHide(2500);
    } else {
      clearTimeout(hideTimerRef.current);
      setVisible(true);
    }
  }, [settingsOpen, scheduleAutoHide]);

  // Reset timeline anchor and playback speed per channel switch
  useEffect(() => {
    originRef.current = null;
    channelLoadAtRef.current = Date.now();
    setBuffering(false);
    setPlaybackSpeed('1');
    setTimeline({
      elapsedText: '00:00',
      bufferedText: '00:00',
      min: 0,
      max: 1,
      value: 0,
      behindLive: false
    });
    const video = document.getElementById('video');
    if (video) video.playbackRate = 1;
    resetAutoHide();
  }, [activeChannelKey, resetAutoHide]);

  useEffect(() => {
    const video = document.getElementById('video');
    if (!video) return undefined;

    const syncTimeline = (force = false) => {
      if (seekingRef.current) return;
      if (!force && !visibleRef.current && !settingsOpenRef.current) return;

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

      const ready = video.readyState >= 2;
      if (originRef.current === null && ready) {
        originRef.current = cur >= 120 || bufStart >= 120 ? cur : 0;
      }

      if (originRef.current !== null && ready) {
        if (cur - originRef.current > 60 && Date.now() - channelLoadAtRef.current < 8000) {
          originRef.current = cur;
        } else if (cur < originRef.current && originRef.current > 0) {
          originRef.current = cur;
        }
      }

      const effectiveOrigin = originRef.current ?? cur;
      const elapsedSec = originRef.current === null ? 0 : Math.max(0, cur - effectiveOrigin);
      const bufferedSec =
        originRef.current === null ? 0 : Math.max(elapsedSec, bufEnd - effectiveOrigin);
      const min = buffered && buffered.length > 0 ? Math.max(bufStart, effectiveOrigin) : effectiveOrigin;
      const max = Math.max(min + 0.1, bufEnd, cur);
      const liveEdge = buffered && buffered.length > 0 ? buffered.end(buffered.length - 1) : bufEnd;
      const behindLive = ready && liveEdge - cur > 6;

      const elapsedText = formatClock(elapsedSec);
      const bufferedText = formatClock(bufferedSec);
      const nextValue = Math.min(max, Math.max(min, cur));

      setTimeline(prev => {
        if (
          prev.elapsedText === elapsedText &&
          prev.bufferedText === bufferedText &&
          prev.behindLive === behindLive &&
          Math.abs(prev.min - min) < 0.05 &&
          Math.abs(prev.max - max) < 0.05 &&
          Math.abs(prev.value - nextValue) < 0.05
        ) {
          return prev;
        }
        return {
          elapsedText,
          bufferedText,
          min,
          max,
          value: nextValue,
          behindLive
        };
      });
    };
    syncTimelineRef.current = syncTimeline;

    const syncPlayState = () => {
      setPaused(video.paused);
      setMuted(video.muted);
      setVolume(video.volume);
      if (!video.paused) {
        setBuffering(false);
        resetAutoHide();
      } else {
        clearTimeout(hideTimerRef.current);
        setVisible(true);
      }
    };

    const onWaiting = () => {
      if (video.src || video.srcObject || video.readyState > 0) {
        setBuffering(true);
      }
    };

    const onCanPlay = () => {
      setBuffering(false);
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
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('playing', onCanPlay);
    video.addEventListener('volumechange', onVolumeChange);
    document.addEventListener('fullscreenchange', onFsChange);

    syncPlayState();
    syncTimeline();

    const interval = setInterval(() => {
      if (!video.paused) syncTimeline();
    }, 300);

    return () => {
      syncTimelineRef.current = null;
      clearInterval(interval);
      clearTimeout(hideTimerRef.current);
      video.removeEventListener('timeupdate', syncTimeline);
      video.removeEventListener('progress', syncTimeline);
      video.removeEventListener('loadedmetadata', syncTimeline);
      video.removeEventListener('play', syncPlayState);
      video.removeEventListener('playing', syncPlayState);
      video.removeEventListener('pause', syncPlayState);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('playing', onCanPlay);
      video.removeEventListener('volumechange', onVolumeChange);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [containerRef, resetAutoHide]);

  // Close settings menu & custom selects when clicking outside
  useEffect(() => {
    const onDocDown = e => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (!target.closest?.('.lg-glass-select')) {
        setOpenSelect(null);
      }
      if (
        settingsOpen &&
        !settingsPanelRef.current?.contains(target) &&
        !settingsBtnRef.current?.contains(target)
      ) {
        setSettingsOpen(false);
        setOpenSelect(null);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [settingsOpen]);

  const togglePlay = useCallback(() => {
    const video = document.getElementById('video');
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    resetAutoHide();
  }, [resetAutoHide]);

  const seekBy = useCallback(
    deltaSec => {
      const video = document.getElementById('video');
      if (!video) return;
      const buffered = video.buffered;
      const min = buffered && buffered.length > 0 ? buffered.start(0) : timeline.min;
      const max =
        buffered && buffered.length > 0 ? buffered.end(buffered.length - 1) : timeline.max;
      const target = Math.min(max, Math.max(min, (video.currentTime || 0) + deltaSec));
      video.currentTime = target;
      resetAutoHide();
    },
    [resetAutoHide, timeline.max, timeline.min]
  );

  const toggleMute = useCallback(() => {
    const video = document.getElementById('video');
    if (!video) return;
    video.muted = !video.muted;
    resetAutoHide();
  }, [resetAutoHide]);

  const applyVolumeFromPointer = useCallback(
    clientY => {
      const el = volSliderRef.current;
      const video = document.getElementById('video');
      if (!el || !video) return;
      const rect = el.getBoundingClientRect();
      const pad = 10;
      const usable = Math.max(1, rect.height - pad * 2);
      const y = Math.min(usable, Math.max(0, clientY - rect.top - pad));
      const nextVol = Math.round((1 - y / usable) * 100) / 100;
      video.volume = nextVol;
      video.muted = nextVol === 0;
      resetAutoHide();
    },
    [resetAutoHide]
  );

  const seekToClientX = useCallback(
    (clientX, commit = true) => {
      const bar = progressBarRef.current;
      const video = document.getElementById('video');
      if (!bar || !video) return;
      const rect = bar.getBoundingClientRect();
      const pos = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
      const targetTime = timeline.min + pos * Math.max(0.1, timeline.max - timeline.min);
      const origin = originRef.current ?? timeline.min;
      const hoverSec = Math.max(0, targetTime - origin);

      setHoverPreview({
        visible: true,
        pct: pos * 100,
        text: formatClock(hoverSec)
      });

      if (commit) {
        setTimeline(prev => ({
          ...prev,
          value: targetTime,
          elapsedText: formatClock(hoverSec)
        }));
        video.currentTime = targetTime;
      }
    },
    [timeline.max, timeline.min]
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

  const toggleFullscreen = useCallback(async () => {
    const target = containerRef?.current || document.getElementById('video');
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await (target.requestFullscreen?.() || target.webkitRequestFullscreen?.());
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen errors
    }
    resetAutoHide();
  }, [containerRef, resetAutoHide]);

  const togglePip = useCallback(async () => {
    const video = document.getElementById('video');
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Ignore PiP rejection if stream metadata not ready
    }
    resetAutoHide();
  }, [resetAutoHide]);

  const qualityOptions = useMemo(() => {
    if (!qualities || qualities.length === 0) {
      return [{ value: 'auto', label: 'Auto' }];
    }
    return [
      { value: 'auto', label: 'Auto' },
      ...qualities.map(q => ({ value: String(q.id), label: q.name }))
    ];
  }, [qualities]);

  const activeQualityLabel = useMemo(() => {
    if (currentQuality === 'auto' || activeQualityId === -1) return 'Auto';
    const match = qualities.find(q => q.id === activeQualityId);
    return match ? match.name : 'Auto';
  }, [qualities, currentQuality, activeQualityId]);

  const activeSpeedLabel = useMemo(() => {
    return SPEED_OPTIONS.find(s => s.value === playbackSpeed)?.label || 'Normal';
  }, [playbackSpeed]);

  const hasSubtitles = subtitleTracks.length > 0;

  const subtitleOptions = useMemo(() => {
    if (!hasSubtitles) return [];
    return [
      { value: '-1', label: 'Off' },
      ...subtitleTracks.map((t, idx) => ({
        value: String(t.id),
        label: formatAudioTrackLabel(t, idx, subtitleTracks.length)
      }))
    ];
  }, [hasSubtitles, subtitleTracks]);

  const activeSubtitleLabel = useMemo(() => {
    if (!hasSubtitles) return 'None';
    if (activeSubtitleId < 0) return 'Off';
    const match = subtitleOptions.find(opt => opt.value === String(activeSubtitleId));
    return match ? match.label : 'Off';
  }, [hasSubtitles, activeSubtitleId, subtitleOptions]);

  const progressPct =
    timeline.max > timeline.min
      ? Math.min(100, Math.max(0, ((timeline.value - timeline.min) / (timeline.max - timeline.min)) * 100))
      : 0;
  const effectiveVol = muted ? 0 : volume;
  const volLevelPct = Math.round(effectiveVol * 100);

  return (
    <div
      className={`lg-player-overlay ${visible || settingsOpen ? 'is-visible' : ''}`}
      onPointerMove={resetAutoHide}
      onTouchStart={resetAutoHide}
      onMouseLeave={() => {
        setVolumeTrayOpen(false);
        setHoverPreview(prev => (prev.visible ? { ...prev, visible: false } : prev));
        scheduleAutoHide(350);
      }}
    >
      {/* Shared SVG displacement distortion filter for Liquid Glass surfaces */}
      <LiquidGlassDefs />

      {/* Subtitle rendering stage (used by DASH TTML captions) */}
      <div ref={subtitleContainerRef} className="lg-subtitle-layer" aria-live="polite" />

      {/* Browser codec / HDR audio-only warning banner */}
      {warningMessage && (
        <div className="lg-warning-toast" role="status" onClick={e => e.stopPropagation()}>
          <span className="lg-warning-text">{warningMessage}</span>
          {onDismissWarning && (
            <button
              type="button"
              className="lg-warning-dismiss"
              aria-label="Dismiss warning"
              onClick={onDismissWarning}
            >
              ×
            </button>
          )}
        </div>
      )}

      {/* Clickable stage for play/pause & double-click fullscreen */}
      <div
        className="lg-click-stage"
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
      />

      {/* Buffering Spinner */}
      {buffering && <div className="lg-loader" aria-label="Buffering stream" />}

      {/* Center Liquid Glass Playback Bubbles (-10s, Play/Pause, +10s) */}
      <div className="lg-c-ctrls" onClick={e => e.stopPropagation()}>
        <LiquidGlassChrome
          className="lg-seek-b"
          ariaLabel="Rewind 10 seconds"
          title="Rewind 10s"
          onClick={() => seekBy(-10)}
        >
          <svg viewBox="0 0 56 56" width="28" height="28">
            <path d="M28 54.402c13.055 0 23.906-10.828 23.906-23.906c0-11.531-8.437-21.305-19.383-23.46v-3.33c0-1.664-1.148-2.11-2.437-1.195l-7.477 5.226c-1.054.75-1.078 1.875 0 2.649l7.453 5.25c1.313.937 2.461.492 2.461-1.196v-3.35c8.86 2.015 15.375 9.914 15.375 19.406A19.84 19.84 0 0 1 28 50.418c-11.063 0-19.945-8.86-19.922-19.922c.023-6.656 3.258-12.539 8.25-16.101c.961-.727 1.266-1.829.656-2.813c-.562-.96-1.851-1.219-2.883-.422C8.055 15.543 4.094 22.621 4.094 30.496c0 13.078 10.828 23.906 23.906 23.906m5.648-14.039c3.891 0 6.446-3.68 6.446-9.304c0-5.672-2.555-9.399-6.446-9.399s-6.445 3.727-6.445 9.399c0 5.625 2.555 9.304 6.445 9.304m-12.21-.281c.913 0 1.5-.633 1.5-1.617V23.723c0-1.149-.61-1.875-1.665-1.875c-.633 0-1.078.21-1.922.773l-3.257 2.18c-.516.375-.774.797-.774 1.36c0 .773.61 1.429 1.36 1.429c.445 0 .656-.094 1.125-.422l2.18-1.594v12.89c0 .962.585 1.618 1.452 1.618m12.21-2.555c-2.062 0-3.398-2.46-3.398-6.468c0-4.079 1.312-6.563 3.398-6.563c2.11 0 3.375 2.461 3.375 6.563c0 4.007-1.289 6.468-3.375 6.468" />
          </svg>
        </LiquidGlassChrome>

        <LiquidGlassChrome
          className={`lg-c-play ${buffering ? 'is-hidden' : ''}`}
          ariaLabel={paused ? 'Play' : 'Pause'}
          title={paused ? 'Play' : 'Pause'}
          onClick={togglePlay}
        >
          {paused ? (
            <svg viewBox="0 0 36 36">
              <path d="M 17 8.6 L 10.89 4.99 C 9.39 4.11 7.5 5.19 7.5 6.93 L 7.5 29.06 C 7.5 30.8 9.39 31.88 10.89 31 L 17 27.4 V 8.6 Z M 17 8.6 V 27.4 L 33 18 L 17 8.6 Z" />
            </svg>
          ) : (
            <svg viewBox="0 0 36 36">
              <path d="M 12.75 4.5 L 9.75 4.5 C 8.5 4.5 7.5 5.5 7.5 6.75 L 7.5 29.25 C 7.5 30.5 8.5 31.5 9.75 31.5 L 12.75 31.5 C 14 31.5 15 30.5 15 29.25 L 15 6.75 C 15 5.5 14 4.5 12.75 4.5 Z M 26.25 4.5 L 23.25 4.5 C 22 4.5 21 5.5 21 6.75 V 29.25 C 21 30.5 22 31.5 23.25 31.5 L 26.25 31.5 C 27.5 31.5 28.5 30.5 28.5 29.25 V 6.75 C 28.5 5.5 27.5 4.5 26.25 4.5 Z" />
            </svg>
          )}
        </LiquidGlassChrome>

        <LiquidGlassChrome
          className="lg-seek-f"
          ariaLabel="Forward 10 seconds"
          title="Forward 10s"
          onClick={() => seekBy(10)}
        >
          <svg viewBox="0 0 56 56" width="28" height="28">
            <path d="M28 54.402c13.055 0 23.906-10.828 23.906-23.906c0-7.875-3.984-14.953-10.008-19.336c-1.03-.797-2.32-.539-2.906.422c-.586.984-.281 2.086.656 2.813c4.993 3.562 8.25 9.445 8.274 16.101C47.945 41.56 39.039 50.418 28 50.418c-11.063 0-19.899-8.86-19.899-19.922c0-9.492 6.516-17.39 15.376-19.406v3.375c0 1.664 1.148 2.11 2.413 1.195l7.5-5.25c1.055-.726 1.079-1.851 0-2.625l-7.476-5.25c-1.29-.937-2.437-.492-2.437 1.196v3.304C12.507 9.168 4.094 18.965 4.094 30.496c0 13.078 10.828 23.906 23.906 23.906m5.672-14.039c3.89 0 6.422-3.68 6.422-9.304c0-5.672-2.532-9.399-6.422-9.399s-6.445 3.727-6.445 9.399c0 5.625 2.554 9.304 6.445 9.304m-12.235-.281c.914 0 1.524-.633 1.524-1.617V23.723c0-1.149-.633-1.875-1.688-1.875c-.633 0-1.054.21-1.922.773l-3.234 2.18c-.539.375-.773.797-.773 1.36c0 .773.609 1.429 1.359 1.429c.422 0 .656-.094 1.125-.422l2.18-1.594v12.89c0 .962.562 1.618 1.43 1.618m12.235-2.555c-2.086 0-3.399-2.46-3.399-6.468c0-4.079 1.29-6.563 3.399-6.563c2.086 0 3.351 2.461 3.351 6.563c0 4.007-1.289 6.468-3.351 6.468" />
          </svg>
        </LiquidGlassChrome>
      </div>

      {/* Liquid Glass Settings Flyout Panel */}
      <div
        ref={settingsPanelRef}
        className={`lg-settings-panel ${settingsOpen ? 'show' : ''}`}
        onClick={e => e.stopPropagation()}
      >
        <div className="lg-settings-header">
          <span>Settings</span>
          <button
            type="button"
            className="lg-ctrl-btn lg-close-settings"
            aria-label="Close settings"
            onClick={() => {
              setSettingsOpen(false);
              setOpenSelect(null);
            }}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="white">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>
        </div>

        <div className="lg-settings-content">
          <div className="lg-setting-item">
            <span>Quality</span>
            <div className={`lg-glass-select ${openSelect === 'quality' ? 'open' : ''}`}>
              <button
                type="button"
                className="lg-glass-select-trigger"
                onClick={() => setOpenSelect(prev => (prev === 'quality' ? null : 'quality'))}
              >
                <span className="lg-glass-select-value">{activeQualityLabel}</span>
                <svg className="lg-glass-select-arrow" viewBox="0 0 10 6">
                  <path d="M0 0l5 6 5-6z" fill="white" />
                </svg>
              </button>
              <div className="lg-glass-select-options">
                {qualityOptions.map(opt => {
                  const isSel =
                    opt.value === 'auto'
                      ? currentQuality === 'auto' || activeQualityId === -1
                      : String(activeQualityId) === opt.value;
                  return (
                    <button
                      type="button"
                      key={opt.value}
                      className={`lg-glass-select-option ${isSel ? 'selected' : ''}`}
                      onClick={() => {
                        onSelectQuality?.(opt.value);
                        setOpenSelect(null);
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="lg-setting-item">
            <span>Subtitle</span>
            <div
              className={`lg-glass-select ${openSelect === 'subtitle' ? 'open' : ''} ${
                !hasSubtitles ? 'is-disabled' : ''
              }`}
              aria-disabled={!hasSubtitles}
            >
              <button
                type="button"
                id="player-subtitle-trigger"
                className="lg-glass-select-trigger"
                disabled={!hasSubtitles}
                onClick={() => {
                  if (!hasSubtitles) return;
                  setOpenSelect(prev => (prev === 'subtitle' ? null : 'subtitle'));
                }}
              >
                <span className="lg-glass-select-value">{activeSubtitleLabel}</span>
                <svg className="lg-glass-select-arrow" viewBox="0 0 10 6">
                  <path d="M0 0l5 6 5-6z" fill="white" />
                </svg>
              </button>
              {hasSubtitles && (
                <div className="lg-glass-select-options">
                  {subtitleOptions.map(opt => {
                    const isSel = String(activeSubtitleId) === opt.value;
                    return (
                      <button
                        type="button"
                        key={opt.value}
                        className={`lg-glass-select-option ${isSel ? 'selected' : ''}`}
                        onClick={() => {
                          onSelectSubtitle?.(opt.value);
                          setOpenSelect(null);
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="lg-setting-item">
            <span>Playback Speed</span>
            <div className={`lg-glass-select ${openSelect === 'speed' ? 'open' : ''}`}>
              <button
                type="button"
                className="lg-glass-select-trigger"
                onClick={() => setOpenSelect(prev => (prev === 'speed' ? null : 'speed'))}
              >
                <span className="lg-glass-select-value">{activeSpeedLabel}</span>
                <svg className="lg-glass-select-arrow" viewBox="0 0 10 6">
                  <path d="M0 0l5 6 5-6z" fill="white" />
                </svg>
              </button>
              <div className="lg-glass-select-options">
                {SPEED_OPTIONS.map(opt => (
                  <button
                    type="button"
                    key={opt.value}
                    className={`lg-glass-select-option ${playbackSpeed === opt.value ? 'selected' : ''}`}
                    onClick={() => {
                      const video = document.getElementById('video');
                      if (video) video.playbackRate = parseFloat(opt.value);
                      setPlaybackSpeed(opt.value);
                      setOpenSelect(null);
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Controls Dock */}
      <div className="lg-ctrl-ctr" onClick={e => e.stopPropagation()}>
        <div className="lg-ctrls">
          {/* Progress / Seek Bar */}
          <div
            ref={progressBarRef}
            className="lg-prog-bar"
            role="slider"
            aria-label="Seek timeline"
            aria-valuemin={timeline.min}
            aria-valuemax={timeline.max}
            aria-valuenow={timeline.value}
            tabIndex={0}
            onPointerDown={e => {
              e.preventDefault();
              seekingRef.current = true;
              progressBarRef.current?.setPointerCapture?.(e.pointerId);
              seekToClientX(e.clientX, true);
              resetAutoHide();
            }}
            onPointerMove={e => {
              if (seekingRef.current) {
                seekToClientX(e.clientX, true);
              } else if (e.pointerType !== 'touch') {
                seekToClientX(e.clientX, false);
              }
            }}
            onPointerUp={e => {
              if (seekingRef.current) {
                seekingRef.current = false;
                progressBarRef.current?.releasePointerCapture?.(e.pointerId);
              }
            }}
            onPointerCancel={() => {
              seekingRef.current = false;
            }}
            onMouseLeave={() => {
              if (!seekingRef.current) setHoverPreview(prev => ({ ...prev, visible: false }));
            }}
          >
            <div className="lg-prog" style={{ width: `${progressPct}%` }} />
            <div
              className={`lg-prev-tt ${hoverPreview.visible ? 'is-shown' : ''}`}
              style={{ left: `${hoverPreview.pct}%` }}
            >
              {hoverPreview.text}
            </div>
          </div>

          {/* Left + Right Liquid Glass Pill Buttons */}
          <div className="lg-btn-ctr">
            <div className="lg-l-ctrls">
              {/* Play/Pause */}
              <LiquidGlassChrome
                className="lg-ctrl-btn lg-play-pause"
                ariaLabel={paused ? 'Play' : 'Pause'}
                onClick={togglePlay}
              >
                {paused ? (
                  <svg viewBox="0 0 36 36">
                    <path d="M 17 8.6 L 10.89 4.99 C 9.39 4.11 7.5 5.19 7.5 6.93 L 7.5 29.06 C 7.5 30.8 9.39 31.88 10.89 31 L 17 27.4 V 8.6 Z M 17 8.6 V 27.4 L 33 18 L 17 8.6 Z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 36 36">
                    <path d="M 12.75 4.5 L 9.75 4.5 C 8.5 4.5 7.5 5.5 7.5 6.75 L 7.5 29.25 C 7.5 30.5 8.5 31.5 9.75 31.5 L 12.75 31.5 C 14 31.5 15 30.5 15 29.25 L 15 6.75 C 15 5.5 14 4.5 12.75 4.5 Z M 26.25 4.5 L 23.25 4.5 C 22 4.5 21 5.5 21 6.75 V 29.25 C 21 30.5 22 31.5 23.25 31.5 L 26.25 31.5 C 27.5 31.5 28.5 30.5 28.5 29.25 V 6.75 C 28.5 5.5 27.5 4.5 26.25 4.5 Z" />
                  </svg>
                )}
              </LiquidGlassChrome>

              {/* Volume Button + Vertical Liquid Glass Capsule Slider */}
              <div
                className={`lg-vol-ctr ${volumeTrayOpen ? 'is-open' : ''}`}
                onMouseEnter={() => setVolumeTrayOpen(true)}
                onMouseLeave={() => {
                  if (!draggingVolRef.current) setVolumeTrayOpen(false);
                }}
              >
                <LiquidGlassChrome
                  className="lg-ctrl-btn lg-volume"
                  ariaLabel={muted || volume === 0 ? 'Unmute' : 'Mute'}
                  onClick={toggleMute}
                >
                  <svg viewBox="0 0 24 24">
                    <path d="M 11.60 2.08 L 11.48 2.14 L 3.91 6.68 C 3.02 7.21 2.28 7.97 1.77 8.87 C 1.26 9.77 1.00 10.79 1 11.83 V 12.16 L 1.01 12.56 C 1.07 13.52 1.37 14.46 1.87 15.29 C 2.38 16.12 3.08 16.81 3.91 17.31 L 11.48 21.85 C 12.16 22.25 13 21.78 13 21 V 3 C 13 2.22 12.16 1.75 11.60 2.08 Z" />
                    {effectiveVol > 0 && (
                      <path d="M 15.53 7.05 C 15.14 7.45 15.16 8.08 15.53 8.46 C 16.52 9.45 17.02 10.72 17 12 C 16.99 13.3 16.46 14.58 15.53 15.53 C 15.14 15.92 15.16 16.56 15.55 16.92 C 15.95 17.3 16.57 17.31 16.95 16.95 C 18.29 15.61 19.01 13.84 19 12 C 18.99 10.12 18.23 8.33 16.95 7.05 C 16.56 6.66 15.92 6.66 15.53 7.05 Z" />
                    )}
                    {effectiveVol >= 0.5 && (
                      <path d="M18.36 4.22C17.97 4.61 17.98 5.25 18.36 5.63C20.09 7.36 21.01 9.65 21 11.99C20.99 14.37 20.04 16.68 18.36 18.36C17.97 18.75 17.97 19.38 18.36 19.77C18.75 20.16 19.38 20.16 19.77 19.77C21.84 17.70 23.01 14.90 23 12C22.99 9.07 21.81 6.26 19.77 4.22C19.38 3.83 18.75 3.83 18.36 4.22 Z" />
                    )}
                    {effectiveVol === 0 && (
                      <path d="M21.29 8.29L19 10.58L16.70 8.29C16.31 7.9 15.68 7.9 15.29 8.29C14.9 8.68 14.9 9.31 15.29 9.70L17.58 12L15.29 14.29C14.9 14.68 14.9 15.31 15.29 15.70C15.68 16.09 16.31 16.09 16.70 15.70L19 13.41L21.29 15.70C21.68 16.09 22.31 16.09 22.70 15.70C23.09 15.31 23.09 14.68 22.70 14.29L20.41 12L22.70 9.70C23.09 9.31 23.09 8.68 22.70 8.29C22.31 7.9 21.68 7.9 21.29 8.29Z" />
                    )}
                  </svg>
                </LiquidGlassChrome>

                <div
                  ref={volSliderRef}
                  className="lg-wrapper lg-vol-sld"
                  role="slider"
                  aria-label="Volume"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={volLevelPct}
                  onPointerDown={e => {
                    e.preventDefault();
                    draggingVolRef.current = true;
                    volSliderRef.current?.setPointerCapture?.(e.pointerId);
                    applyVolumeFromPointer(e.clientY);
                  }}
                  onPointerMove={e => {
                    if (draggingVolRef.current) applyVolumeFromPointer(e.clientY);
                  }}
                  onPointerUp={e => {
                    if (draggingVolRef.current) {
                      draggingVolRef.current = false;
                      volSliderRef.current?.releasePointerCapture?.(e.pointerId);
                    }
                  }}
                  onPointerCancel={() => {
                    draggingVolRef.current = false;
                  }}
                >
                  <div className="lg-effect" />
                  <div className="lg-shine" />
                  <div className="lg-constant" />
                  <div className="lg-content">
                    <div
                      className="lg-vol-sld-trk"
                      style={{ '--volume-level': `${volLevelPct}%` }}
                    >
                      <svg className="lg-vol-wave-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M3 10v4h2v-4H3zm4-3v10h2V7H7zm4-3v16h2V4h-2zm4 4v8h2V8h-2zm4 2v4h2v-4h-2z"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              {/* Time Display Pill (Elapsed / Buffered) */}
              <LiquidGlassChrome
                className="lg-time-display"
                role="presentation"
                title="Elapsed time / Buffered time"
              >
                <div className="lg-time">
                  <span className="vc-time-elapsed">{timeline.elapsedText}</span>
                  {' / '}
                  <span className="vc-time-buffered">{timeline.bufferedText}</span>
                </div>
              </LiquidGlassChrome>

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
            </div>

            {/* Right Controls Capsule (Settings, Fullscreen, Picture-in-Picture) */}
            <div className="lg-r-ctrls">
              <div className="lg-wrapper lg-r-ctrls-btns">
                <div className="lg-effect" />
                <div className="lg-shine" />
                <div className="lg-constant" />
                <div className="lg-content lg-r-ctrls-row">
                  <button
                    ref={settingsBtnRef}
                    type="button"
                    className="lg-ctrl-btn lg-settings-btn"
                    aria-label="Player settings"
                    aria-expanded={settingsOpen}
                    onClick={() => {
                      setSettingsOpen(prev => !prev);
                      setOpenSelect(null);
                      resetAutoHide();
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22">
                      <path d="M12.84 1H11.15C10.30.99 9.5 1.58 9.23 2.44L9.19 2.61C8.96 3.55 8.11 4.29 7.15 4.46L5.27 4.87C4.29 4.54 3.24 4.94 2.89 5.77L2.05 7.23C1.61 8.05 1.85 9.09 2.58 9.84C3.15 10.39 3.50 11.15 3.50 12C3.47 12.92 3.09 13.73 2.47 14.26C1.82 14.87 1.65 15.92 2.05 16.76L2.89 18.22C3.35 19.04 4.35 19.41 5.27 19.12C6.25 18.81 7.29 19.03 7.89 19.44C8.55 19.91 9.02 20.61 9.19 21.38C9.42 22.36 10.22 23.00 11.15 23H12.84C13.78 23.00 14.58 22.36 14.80 21.38C15.05 20.38 15.72 19.56 16.64 19.16C17.34 18.89 18.08 18.89 18.89 19.17C19.83 19.40 20.73 18.92 21.10 18.23L21.95 16.76C22.35 15.96 22.14 14.85 21.53 14.26C20.88 13.68 20.51 12.86 20.50 12C20.50 11.13 20.89 10.28 21.53 9.73C22.16 9.13 22.36 8.05 21.95 7.23L21.10 5.76C20.64 4.94 19.68 4.62 18.72 4.87C17.85 5.14 16.92 5.02 16.25 4.63C15.51 4.18 14.99 3.44 14.80 2.61C14.58 1.64 13.78.99 12.84 1ZM11.15 3H12.84C13.15 4.49 14.08 5.74 15.25 6.37C16.58 7.12 18.06 7.2 19.37 6.76L20.21 8.23C19.11 9.24 18.5 10.58 18.5 12C18.5 13.41 19.11 14.77 20.21 15.76L19.37 17.23C18.01 16.76 16.47 16.92 15.25 17.63C14.01 18.37 13.12 19.60 12.84 21H11.15C10.85 19.56 9.95 18.32 8.75 17.62C7.47 16.9 5.95 16.77 4.62 17.23L3.78 15.76C4.88 14.75 5.49 13.42 5.5 12C5.5 10.57 4.88 9.23 3.78 8.23L4.62 6.76C5.98 7.22 7.51 7.08 8.75 6.37C9.98 5.65 10.87 4.40 11.15 3ZM12 8C9.79 8 8 9.79 8 12C8 14.21 9.79 16 12 16C14.21 16 16 14.21 16 12C16 9.79 14.21 8 12 8ZM12 10C13.1 10 14 10.9 14 12C14 13.1 13.1 14 12 14C10.9 14 10 13.1 10 12C10 10.9 10.9 10 12 10Z" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="lg-ctrl-btn lg-fs-btn"
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                    onClick={toggleFullscreen}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22">
                      {isFullscreen ? (
                        <path d="M3 19h11v2H3l-.20-.01a2 2 0 0 1-1.78-1.78L1 19v-7h2v7Zm19.00-5a1 1 0 1 1 0 2h-4v4a1 1 0 1 1-2 0v-6h6ZM21 3a2 2 0 0 1 2 2v7h-2V5H10V3h11ZM7.00 3a1 1 0 0 1 1 1v6h-6a1 1 0 0 1 0-2h4V4a1 1 0 0 1 1-1Z" />
                      ) : (
                        <path d="M21 3a2 2 0 0 1 2 2v14a2 2 0 0 1-1.79 1.99L21 21H3l-.20-.01a2 2 0 0 1-1.78-1.78L1 19V5a2 2 0 0 1 2-2h18ZM3 19h18V5H3v14Zm15-8a1 1 0 0 1 1 1v5h-5a1 1 0 1 1 0-2h3v-3a1 1 0 0 1 1-1Zm-8-4a1 1 0 1 1 0 2H7v3a1 1 0 1 1-2 0V7h5Z" />
                      )}
                    </svg>
                  </button>

                  <button
                    type="button"
                    className="lg-ctrl-btn lg-pip-btn"
                    aria-label="Picture in Picture"
                    onClick={togglePip}
                  >
                    <svg viewBox="0 0 24 24" width="22" height="22" className="lg-pip-svg">
                      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2">
                        <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
                        <rect width="10" height="7" x="12" y="13" rx="2" />
                      </g>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(VideoControls);
