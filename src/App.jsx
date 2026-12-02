import { lazy, Suspense, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { themeController } from './core/theme';
import { backgroundSystem } from './core/background';
import { AppConfig } from './core/config';
import NavClock from './components/NavClock';
import ChannelListPanel from './components/ChannelListPanel';
import NowPlayingBar from './components/NowPlayingBar';
import ParticleText from './components/ParticleText';
import StaggeredMenu from './components/StaggeredMenu';

const DevLanyardModal = lazy(() => import('./components/DevLanyardModal'));

const FAVORITES_KEY = 'leaf-tv-favorites';

function shallowEqualObj(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}

function tracksEqual(a = [], b = []) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].name !== b[i].name) return false;
  }
  return true;
}
const LANG_DISPLAY_MAP = {
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  und: 'Default'
};
const SOCIAL_LINKS = [{ label: 'GitHub — Hasan Imroz', link: 'https://github.com/hasan-psl' }];
const STAGGER_COLORS_DARK = ['rgba(152, 255, 152, 0.28)', '#13221a', '#0c1218'];
const STAGGER_COLORS_LIGHT = ['rgba(34, 139, 34, 0.22)', '#d8f3dc', '#f4f7fb'];

function loadSavedFavorites() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

export default function App() {
  const [channels, setChannels] = useState([]);
  const [grouped, setGrouped] = useState({});
  const [activeChannel, setActiveChannel] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState(loadSavedFavorites);

  const [playbackInfo, setPlaybackInfo] = useState({});
  const [streamMeta, setStreamMeta] = useState({
    hasTracks: false,
    audioTracks: [],
    qualities: [],
    activeAudioId: -1,
    activeQualityId: -1,
    currentQuality: 'auto'
  });

  const [themeMode, setThemeMode] = useState(themeController.currentMode);
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  );
  const [ecoMode, setEcoMode] = useState(themeController.ecoMode);
  const [bgAnimEnabled, setBgAnimEnabled] = useState(backgroundSystem.isAnimationEnabled);

  const [leftOpenMobile, setLeftOpenMobile] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [lanyardOpen, setLanyardOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: none) and (pointer: coarse)').matches
  );

  const playerRef = useRef(null);
  const channelsRef = useRef([]);
  const activeChannelRef = useRef(null);
  const loadTimerRef = useRef(null);
  const optionsBtnRef = useRef(null);

  channelsRef.current = channels;
  activeChannelRef.current = activeChannel;

  const selectChannel = useCallback(channel => {
    if (!channel) return;
    setActiveChannel(channel);
    setLeftOpenMobile(false);
    setPlaybackInfo({});
    setStreamMeta({
      hasTracks: false,
      audioTracks: [],
      qualities: [],
      activeAudioId: -1,
      activeQualityId: -1,
      currentQuality: 'auto'
    });
    // Yield briefly so GooeyNav paints its initial animation frames before heavy stream teardown/MSE init
    clearTimeout(loadTimerRef.current);
    loadTimerRef.current = setTimeout(() => {
      playerRef.current?.loadStream(channel.streamUrl);
    }, 60);
  }, []);

  // Lazy-load heavy player & playlist engines after initial paint
  useEffect(() => {
    let cancelled = false;

    async function initHeavy() {
      const [{ PlayerSystem }, { PlaylistLoaderSystem }] = await Promise.all([
        import('./player/player'),
        import('./core/playlist')
      ]);

      if (cancelled) return;

      const playerSystem = new PlayerSystem('video', 'player-error-overlay');
      playerRef.current = playerSystem;

      playerSystem.onTracksChangedCallback = ({
        audioTracks,
        qualities,
        currentQuality,
        activeAudioId,
        activeQualityId,
        playbackInfo: nextInfo
      }) => {
        if (cancelled) return;
        const safeInfo = nextInfo || {};
        setPlaybackInfo(prev => (shallowEqualObj(prev, safeInfo) ? prev : safeInfo));

        const nextAudio = audioTracks || [];
        const nextQualities = qualities || [];
        const nextAudioId = activeAudioId ?? -1;
        const nextQualityId = activeQualityId ?? -1;
        const nextCurrentQuality = currentQuality || 'auto';

        setStreamMeta(prev => {
          if (
            prev.hasTracks &&
            prev.activeAudioId === nextAudioId &&
            prev.activeQualityId === nextQualityId &&
            prev.currentQuality === nextCurrentQuality &&
            tracksEqual(prev.audioTracks, nextAudio) &&
            tracksEqual(prev.qualities, nextQualities)
          ) {
            return prev;
          }
          return {
            hasTracks: true,
            audioTracks: nextAudio,
            qualities: nextQualities,
            activeAudioId: nextAudioId,
            activeQualityId: nextQualityId,
            currentQuality: nextCurrentQuality
          };
        });
      };

      const ready = await playerSystem.init();
      if (!ready || cancelled) return;

      const playlistLoader = new PlaylistLoaderSystem(AppConfig.PLAYLIST_URL);
      const { channels: loadedChannels, grouped: loadedGrouped } =
        await playlistLoader.fetchPlaylist();

      if (cancelled) return;

      setChannels(loadedChannels);
      setGrouped(loadedGrouped);

      if (loadedChannels.length > 0) {
        const first = loadedChannels[0];
        setActiveChannel(first);
        playerSystem.loadStream(first.streamUrl);
      }
    }

    initHeavy();

    return () => {
      cancelled = true;
      clearTimeout(loadTimerRef.current);
      playerRef.current?._destroyAll();
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = e => {
      if (
        e.target.tagName === 'INPUT' ||
        e.target.tagName === 'TEXTAREA' ||
        e.target.tagName === 'SELECT'
      ) {
        return;
      }

      const video = document.getElementById('video');
      const list = channelsRef.current;
      const current = activeChannelRef.current;
      const currentIndex = current
        ? list.findIndex(ch => ch.streamUrl === current.streamUrl)
        : -1;

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          if (currentIndex > 0) {
            selectChannel(list[currentIndex - 1]);
          }
          break;
        case 'ArrowDown':
          e.preventDefault();
          if (currentIndex !== -1 && currentIndex < list.length - 1) {
            selectChannel(list[currentIndex + 1]);
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (video && video.currentTime > 5) {
            video.currentTime -= 5;
          } else if (video) {
            video.currentTime = 0;
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (video && video.duration) {
            video.currentTime = Math.min(video.currentTime + 5, video.duration);
          }
          break;
        case ' ':
          e.preventDefault();
          if (video) {
            if (video.paused) video.play();
            else video.pause();
          }
          break;
        case 'f':
        case 'F':
        case 'Enter':
          e.preventDefault();
          if (!document.fullscreenElement) {
            if (video?.requestFullscreen) video.requestFullscreen();
            else if (video?.webkitRequestFullscreen) video.webkitRequestFullscreen();
          } else if (document.exitFullscreen) {
            document.exitFullscreen();
          }
          break;
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectChannel]);

  // Keep resolvedTheme synced with data-theme (including OS system theme changes)
  useEffect(() => {
    const sync = () => {
      setResolvedTheme(
        document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
      );
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });

    const touchQuery = window.matchMedia?.('(hover: none) and (pointer: coarse)');
    const syncTouch = e => setIsTouchDevice(e.matches);
    touchQuery?.addEventListener?.('change', syncTouch);

    return () => {
      observer.disconnect();
      touchQuery?.removeEventListener?.('change', syncTouch);
    };
  }, []);

  // Keep active channel scrolled into view on channel surf
  useEffect(() => {
    const el =
      document.querySelector('#channel-list-container .gooey-nav__item[data-active]') ||
      document.querySelector('#channel-list-container .channel-item.active');
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [activeChannel]);

  const handleToggleFavorite = useCallback(channel => {
    if (!channel?.streamUrl) return;
    setFavorites(prev => {
      const next = new Set(prev);
      if (next.has(channel.streamUrl)) next.delete(channel.streamUrl);
      else next.add(channel.streamUrl);
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify([...next]));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const handleThemeToggle = () => {
    themeController.toggleTheme();
    setThemeMode(themeController.currentMode);
  };

  const handleBgAnimToggle = () => {
    const next = backgroundSystem.setAnimation();
    setBgAnimEnabled(next);
  };

  const handleEcoModeToggle = () => {
    const next = !ecoMode;
    themeController.setEcoMode(next);
    setEcoMode(next);
  };

  const handleAudioChange = useCallback(val => {
    playerRef.current?.setAudioLanguage(val);
    setStreamMeta(prev => ({
      ...prev,
      activeAudioId: parseInt(val, 10)
    }));
  }, []);

  const handleQualityChange = useCallback(val => {
    playerRef.current?.setVideoQuality(val);
    setStreamMeta(prev => ({
      ...prev,
      currentQuality: val === 'auto' ? 'auto' : val,
      activeQualityId: val === 'auto' ? -1 : parseInt(val, 10)
    }));
  }, []);

  const handleCloseLeftMobile = useCallback(() => setLeftOpenMobile(false), []);

  const themeBadge =
    themeMode === 'system' ? 'Auto' : themeMode === 'dark' ? 'Dark' : 'Light';
  const accentColor = resolvedTheme === 'light' ? '#228b22' : '#98ff98';

  const {
    audioTracks = [],
    qualities = [],
    activeAudioId = -1,
    activeQualityId = -1,
    currentQuality = 'auto'
  } = streamMeta || {};

  const optionsMenuItems = useMemo(
    () => [
      {
        label: 'Audio Track',
        render: (
          <select
            id="audio-select"
            className="glass-select"
            aria-label="Audio Track"
            value={
              audioTracks.length > 0
                ? String(activeAudioId >= 0 ? activeAudioId : audioTracks[0].id)
                : 'default'
            }
            onChange={e => handleAudioChange(e.target.value)}
          >
            {audioTracks.length > 0 ? (
              audioTracks.map(track => {
                const lang = track.language || 'und';
                const langLabel = LANG_DISPLAY_MAP[lang] || lang;
                const label =
                  track.name && track.name !== langLabel
                    ? `${langLabel} (${track.name})`
                    : langLabel;
                return (
                  <option key={track.id} value={String(track.id)}>
                    {label}
                  </option>
                );
              })
            ) : (
              <option value="default">Default / Main</option>
            )}
          </select>
        )
      },
      {
        label: 'Video Quality',
        render: (
          <select
            id="quality-select"
            className="glass-select"
            aria-label="Video Quality"
            value={
              qualities.length > 0
                ? currentQuality === 'auto' || activeQualityId === -1
                  ? 'auto'
                  : String(activeQualityId)
                : 'source'
            }
            onChange={e => handleQualityChange(e.target.value)}
          >
            {qualities.length > 0 ? (
              <>
                <option value="auto">Auto (Adaptive)</option>
                {qualities.map(level => (
                  <option key={level.id} value={String(level.id)}>
                    {level.name}
                  </option>
                ))}
              </>
            ) : (
              <option value="source">Source Quality</option>
            )}
          </select>
        )
      },
      {
        label: 'Ambient Leaves',
        render: (
          <button
            type="button"
            id="bg-animation-toggle"
            className={`glass-toggle-row ${bgAnimEnabled ? 'is-on' : ''}`}
            aria-pressed={bgAnimEnabled}
            onClick={handleBgAnimToggle}
          >
            <div className="toggle-row-text">
              <span className="toggle-row-title">🍃 Falling Leaves</span>
              <span className="toggle-row-sub" id="bg-animation-status">
                {bgAnimEnabled ? 'ON' : 'OFF'}
              </span>
            </div>
            <span className="toggle-switch" aria-hidden="true">
              <span className="toggle-thumb" />
            </span>
          </button>
        )
      },
      {
        label: 'Eco Mode',
        render: (
          <button
            type="button"
            id="eco-mode-toggle"
            className={`glass-toggle-row ${ecoMode ? 'is-on' : ''}`}
            aria-pressed={ecoMode}
            onClick={handleEcoModeToggle}
          >
            <div className="toggle-row-text">
              <span className="toggle-row-title">Low Performance Mode</span>
              <span className="toggle-row-sub" id="eco-mode-status">
                {ecoMode ? 'ON' : 'OFF'}
              </span>
            </div>
            <span className="toggle-switch" aria-hidden="true">
              <span className="toggle-thumb" />
            </span>
          </button>
        )
      }
    ],
    [
      audioTracks,
      activeAudioId,
      qualities,
      currentQuality,
      activeQualityId,
      bgAnimEnabled,
      ecoMode,
      handleAudioChange,
      handleQualityChange
    ]
  );

  return (
    <>
      <header className="glass-navbar">
        <div className="navbar-brand" style={{ flex: 1 }}>
          <button
            type="button"
            className="mobile-menu-btn"
            id="mobile-menu-toggle"
            aria-label="Open channels"
            onClick={() => {
              setLeftOpenMobile(prev => !prev);
              setOptionsOpen(false);
            }}
          >
            ☰
          </button>
          <img
            src="https://github.com/hasan-psl/Leaf-TV/blob/main/resources/logo/logo.png?raw=true"
            alt="Leaf-TV logo"
            style={{ height: '28px', width: 'auto', display: 'block' }}
          />
          <ParticleText
            text="Leaf-TV"
            className="navbar-brand-particle"
            particleSize={1.65}
            density={2}
            color="currentColor"
            highlightColor={accentColor}
            highlightMode="motion"
            shape="circle"
            intro="gather"
            scatter={42}
            gatherDuration={1200}
            stagger={260}
            clickBurst={!ecoMode}
            burstStrength={0.6}
            pointerRepel={ecoMode || isTouchDevice ? 0 : 18}
            repelRadius={46}
            idleDrift={0}
            trigger="mount"
            fontSize="1.5rem"
            fontWeight={800}
            fontFamily="inherit"
            glow={!ecoMode && !isTouchDevice}
          />
        </div>

        <NavClock />

        <div className="navbar-controls">
          <input
            type="text"
            className="search-input"
            placeholder="Search channels..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="Search channels"
          />
          <div className="navbar-actions">
            <button
              type="button"
              className="glass-button"
              id="theme-toggle"
              onClick={handleThemeToggle}
            >
              Theme: {themeBadge}
            </button>
            <button
              ref={optionsBtnRef}
              type="button"
              className={`glass-button options-toggle-btn ${optionsOpen ? 'is-open' : ''}`}
              id="options-toggle"
              aria-label={optionsOpen ? 'Close options' : 'Open options'}
              aria-expanded={optionsOpen}
              aria-controls="staggered-menu-panel"
              onClick={() => {
                setOptionsOpen(prev => !prev);
                setLeftOpenMobile(false);
              }}
            >
              <span>{optionsOpen ? 'Close' : 'Options'}</span>
              <span className={`sm-icon ${optionsOpen ? 'is-open' : ''}`} aria-hidden="true">
                <span className="sm-icon-line" />
                <span className="sm-icon-line sm-icon-line-v" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="main-layout">
        {leftOpenMobile && (
          <button
            type="button"
            className="mobile-drawer-backdrop"
            aria-label="Close channel drawer"
            onClick={handleCloseLeftMobile}
          />
        )}

        <ChannelListPanel
          grouped={grouped}
          totalCount={channels.length}
          activeChannel={activeChannel}
          onSelectChannel={selectChannel}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          favorites={favorites}
          onToggleFavorite={handleToggleFavorite}
          theme={resolvedTheme}
          ecoMode={ecoMode}
          isTouchDevice={isTouchDevice}
          isOpenMobile={leftOpenMobile}
          onCloseMobile={handleCloseLeftMobile}
        />

        <div className="player-column">
          <div className="player-container" id="player-container">
            <video id="video" controls autoPlay playsInline />
            <div id="player-error-overlay" className="player-error-overlay" style={{ display: 'none' }} />
          </div>

          <NowPlayingBar
            activeChannel={activeChannel}
            isFavorite={Boolean(activeChannel && favorites.has(activeChannel.streamUrl))}
            onToggleFavorite={handleToggleFavorite}
            playbackInfo={playbackInfo}
            ecoMode={ecoMode}
            isTouchDevice={isTouchDevice}
          />
        </div>
      </main>

      <StaggeredMenu
        position="right"
        isFixed={true}
        showHeader={false}
        open={optionsOpen}
        onOpenChange={setOptionsOpen}
        externalToggleRef={optionsBtnRef}
        items={optionsMenuItems}
        socialItems={SOCIAL_LINKS}
        displaySocials={true}
        displayItemNumbering={true}
        colors={resolvedTheme === 'light' ? STAGGER_COLORS_LIGHT : STAGGER_COLORS_DARK}
        accentColor={accentColor}
        closeOnClickAway={true}
        className="options-staggered-menu"
      />

      <footer className="app-footer">
        <button
          type="button"
          className="footer-dev-trigger"
          onMouseEnter={() => {
            import('./components/DevLanyardModal');
          }}
          onFocus={() => {
            import('./components/DevLanyardModal');
          }}
          onClick={() => setLanyardOpen(true)}
        >
          Curious about the dev?
        </button>
      </footer>

      {lanyardOpen && (
        <Suspense fallback={null}>
          <DevLanyardModal
            open={lanyardOpen}
            isMobile={isTouchDevice}
            onClose={() => setLanyardOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
