import { lazy, Suspense, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { themeController } from './core/theme';
import { backgroundSystem } from './core/background';
import { AppConfig } from './core/config';
import NavClock from './components/NavClock';
import ChannelListPanel from './components/ChannelListPanel';
import NowPlayingBar, { formatAudioTrackLabel, formatShortCodec } from './components/NowPlayingBar';
import VideoControls from './components/VideoControls';
import CardNav from './components/CardNav';
import ParticleText from './components/ParticleText';
import StaggeredMenu from './components/StaggeredMenu';

const DevLanyardModal = lazy(() => import('./components/DevLanyardModal'));

const FAVORITES_KEY = 'leaf-tv-favorites';
const PLAYLIST_ONLINE_KEY = 'leaf-tv-online-playlist';
const CUSTOM_PLAYLIST_KEY = 'leaf-tv-custom-playlist';
const MIN_BUFFER_KEY = 'player-min-buffer';
const DEFAULT_MIN_BUFFER_SEC = 15;
const INITIAL_STREAM_META = {
  hasTracks: false,
  audioTracks: [],
  subtitleTracks: [],
  qualities: [],
  activeAudioId: -1,
  activeQualityId: -1,
  activeSubtitleId: -1,
  currentQuality: 'auto'
};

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

function loadOnlinePlaylistPref() {
  try {
    return localStorage.getItem(PLAYLIST_ONLINE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function loadSavedCustomPlaylist() {
  try {
    const raw = localStorage.getItem(CUSTOM_PLAYLIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.channels) && parsed.channels.length > 0 && parsed.grouped) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function formatLoadedPlaylistStatus(name, count) {
  return `${name} loaded with ${count} ${count === 1 ? 'channel' : 'channels'}`;
}

function loadSavedMinBuffer() {
  try {
    const raw = localStorage.getItem(MIN_BUFFER_KEY);
    if (!raw) return DEFAULT_MIN_BUFFER_SEC;
    const parsed = parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return DEFAULT_MIN_BUFFER_SEC;
    return Math.min(60, Math.max(5, parsed));
  } catch {
    return DEFAULT_MIN_BUFFER_SEC;
  }
}

export default function App() {
  const [channels, setChannels] = useState([]);
  const [grouped, setGrouped] = useState({});
  const [activeChannel, setActiveChannel] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState(loadSavedFavorites);

  const [playbackInfo, setPlaybackInfo] = useState({});
  const [streamMeta, setStreamMeta] = useState(INITIAL_STREAM_META);
  const [playerWarning, setPlayerWarning] = useState('');

  const [themeMode, setThemeMode] = useState(themeController.currentMode);
  const [resolvedTheme, setResolvedTheme] = useState(() =>
    document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'
  );
  const [ecoMode, setEcoMode] = useState(themeController.ecoMode);
  const [bgAnimEnabled, setBgAnimEnabled] = useState(backgroundSystem.isAnimationEnabled);
  const [minBufferInput, setMinBufferInput] = useState(() => String(loadSavedMinBuffer()));
  const [useOnlinePlaylist, setUseOnlinePlaylist] = useState(loadOnlinePlaylistPref);
  const [customPlaylist, setCustomPlaylist] = useState(loadSavedCustomPlaylist);
  const [playlistStatus, setPlaylistStatus] = useState(() => {
    const saved = loadSavedCustomPlaylist();
    return saved
      ? formatLoadedPlaylistStatus(saved.name, saved.channels.length)
      : 'No playlist loaded';
  });

  const [leftOpenMobile, setLeftOpenMobile] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [lanyardOpen, setLanyardOpen] = useState(false);
  const [cardNavMode, setCardNavMode] = useState(null); // null | 'resolution' | 'language' | 'media'
  const [cardNavOpen, setCardNavOpen] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(hover: none) and (pointer: coarse)').matches
  );

  const playerRef = useRef(null);
  const playerContainerRef = useRef(null);
  const subtitleContainerRef = useRef(null);
  const cardNavCloseTimerRef = useRef(null);
  const playlistLoaderRef = useRef(null);
  const playlistParserRef = useRef(null);
  const playlistFileInputRef = useRef(null);
  const channelsRef = useRef([]);
  const activeChannelRef = useRef(null);
  const loadTimerRef = useRef(null);
  const optionsBtnRef = useRef(null);
  const useOnlinePlaylistRef = useRef(useOnlinePlaylist);
  const customPlaylistRef = useRef(customPlaylist);

  useOnlinePlaylistRef.current = useOnlinePlaylist;
  customPlaylistRef.current = customPlaylist;

  channelsRef.current = channels;
  activeChannelRef.current = activeChannel;

  const selectChannel = useCallback(channel => {
    if (!channel) return;
    setActiveChannel(channel);
    setLeftOpenMobile(false);
    setPlaybackInfo({});
    setPlayerWarning('');
    setStreamMeta(INITIAL_STREAM_META);
    // Yield briefly so GooeyNav paints its initial animation frames before heavy stream teardown/MSE init
    clearTimeout(loadTimerRef.current);
    loadTimerRef.current = setTimeout(() => {
      playerRef.current?.loadStream(channel.streamUrl, {
        clearkeys: channel.clearkeys,
        drm: channel.drm
      });
    }, 60);
  }, []);

  const applyPlaylistData = useCallback((loadedChannels = [], loadedGrouped = {}) => {
    setChannels(loadedChannels);
    setGrouped(loadedGrouped);
    setSearchQuery('');
    setPlaybackInfo({});
    setPlayerWarning('');
    setStreamMeta(INITIAL_STREAM_META);

    if (loadedChannels.length > 0) {
      const first = loadedChannels[0];
      setActiveChannel(first);
      clearTimeout(loadTimerRef.current);
      playerRef.current?.loadStream(first.streamUrl, {
        clearkeys: first.clearkeys,
        drm: first.drm
      });
    } else {
      setActiveChannel(null);
      clearTimeout(loadTimerRef.current);
      playerRef.current?._destroyAll();
      playerRef.current?.hideErrorOverlay();
    }
  }, []);

  // Lazy-load heavy player & playlist engines after initial paint
  useEffect(() => {
    let cancelled = false;

    async function initHeavy() {
      const [{ PlayerSystem }, { PlaylistLoaderSystem, parsePlaylistContent }] = await Promise.all([
        import('./player/player'),
        import('./core/playlist')
      ]);

      if (cancelled) return;

      playlistParserRef.current = parsePlaylistContent;
      const playerSystem = new PlayerSystem('video', 'player-error-overlay');
      playerRef.current = playerSystem;
      if (subtitleContainerRef.current) {
        playerSystem.setSubtitleContainer(subtitleContainerRef.current);
      }

      playerSystem.onWarningCallback = (msg) => {
        if (!cancelled) setPlayerWarning(msg || '');
      };

      playerSystem.onTracksChangedCallback = ({
        audioTracks,
        subtitleTracks,
        qualities,
        currentQuality,
        activeAudioId,
        activeQualityId,
        activeSubtitleId,
        playbackInfo: nextInfo
      }) => {
        if (cancelled) return;
        const safeInfo = nextInfo || {};
        setPlaybackInfo(prev => (shallowEqualObj(prev, safeInfo) ? prev : safeInfo));

        const nextAudio = audioTracks || [];
        const nextSubtitles = subtitleTracks || [];
        const nextQualities = qualities || [];
        const nextAudioId = activeAudioId ?? -1;
        const nextQualityId = activeQualityId ?? -1;
        const nextSubtitleId = activeSubtitleId ?? -1;
        const nextCurrentQuality = currentQuality || 'auto';

        setStreamMeta(prev => {
          if (
            prev.hasTracks &&
            prev.activeAudioId === nextAudioId &&
            prev.activeQualityId === nextQualityId &&
            prev.activeSubtitleId === nextSubtitleId &&
            prev.currentQuality === nextCurrentQuality &&
            tracksEqual(prev.audioTracks, nextAudio) &&
            tracksEqual(prev.subtitleTracks, nextSubtitles) &&
            tracksEqual(prev.qualities, nextQualities)
          ) {
            return prev;
          }
          return {
            hasTracks: true,
            audioTracks: nextAudio,
            subtitleTracks: nextSubtitles,
            qualities: nextQualities,
            activeAudioId: nextAudioId,
            activeQualityId: nextQualityId,
            activeSubtitleId: nextSubtitleId,
            currentQuality: nextCurrentQuality
          };
        });
      };

      const ready = await playerSystem.init();
      if (!ready || cancelled) return;

      const playlistLoader = new PlaylistLoaderSystem(AppConfig.PLAYLIST_URL);
      playlistLoaderRef.current = playlistLoader;

      if (useOnlinePlaylistRef.current) {
        const { channels: loadedChannels, grouped: loadedGrouped } =
          await playlistLoader.fetchPlaylist();

        if (cancelled) return;
        applyPlaylistData(loadedChannels, loadedGrouped);
      } else {
        const savedCustom = customPlaylistRef.current;
        if (savedCustom?.channels?.length > 0) {
          applyPlaylistData(savedCustom.channels, savedCustom.grouped);
        } else {
          applyPlaylistData([], {});
        }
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
        ? list.findIndex(ch =>
            ch.id && current.id ? ch.id === current.id : ch.streamUrl === current.streamUrl
          )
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
        case 'Enter': {
          e.preventDefault();
          const target = playerContainerRef.current || video;
          if (!document.fullscreenElement) {
            if (target?.requestFullscreen) target.requestFullscreen();
            else if (target?.webkitRequestFullscreen) target.webkitRequestFullscreen();
          } else if (document.exitFullscreen) {
            document.exitFullscreen();
          }
          break;
        }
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

  const commitMinBuffer = useCallback(rawValue => {
    const trimmed = String(rawValue ?? '').trim();
    const parsed = trimmed === '' ? DEFAULT_MIN_BUFFER_SEC : parseInt(trimmed, 10);
    const clamped = Number.isFinite(parsed)
      ? Math.min(60, Math.max(5, parsed))
      : DEFAULT_MIN_BUFFER_SEC;
    setMinBufferInput(String(clamped));
    try {
      localStorage.setItem(MIN_BUFFER_KEY, String(clamped));
    } catch {
      // Ignore storage errors
    }
    playerRef.current?.setMinimumBuffer?.(clamped);
  }, []);

  const handleMinBufferInputChange = useCallback(e => {
    const val = e.target.value;
    setMinBufferInput(val);
    if (val === '') return;
    const parsed = parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 60) {
      try {
        localStorage.setItem(MIN_BUFFER_KEY, String(parsed));
      } catch {
        // Ignore storage errors
      }
      playerRef.current?.setMinimumBuffer?.(parsed);
    }
  }, []);

  const handleMinBufferBlur = useCallback(() => {
    commitMinBuffer(minBufferInput);
  }, [commitMinBuffer, minBufferInput]);

  const handleOnlinePlaylistToggle = useCallback(async () => {
    const nextOnline = !useOnlinePlaylistRef.current;
    setUseOnlinePlaylist(nextOnline);
    try {
      localStorage.setItem(PLAYLIST_ONLINE_KEY, String(nextOnline));
    } catch {
      // Ignore storage quota errors
    }

    if (nextOnline) {
      let loader = playlistLoaderRef.current;
      if (!loader) {
        const { PlaylistLoaderSystem, parsePlaylistContent } = await import('./core/playlist');
        playlistParserRef.current = parsePlaylistContent;
        loader = new PlaylistLoaderSystem(AppConfig.PLAYLIST_URL);
        playlistLoaderRef.current = loader;
      }
      const { channels: loadedChannels, grouped: loadedGrouped } =
        await loader.fetchPlaylist({ forceRefresh: true });
      if (useOnlinePlaylistRef.current) {
        applyPlaylistData(loadedChannels, loadedGrouped);
      }
    } else {
      const savedCustom = customPlaylistRef.current;
      if (savedCustom?.channels?.length > 0) {
        applyPlaylistData(savedCustom.channels, savedCustom.grouped);
      } else {
        applyPlaylistData([], {});
      }
    }
  }, [applyPlaylistData]);

  const handleCustomPlaylistFileChange = useCallback(
    async e => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      try {
        const text = await file.text();
        let parser = playlistParserRef.current;
        if (!parser) {
          const { parsePlaylistContent } = await import('./core/playlist');
          parser = parsePlaylistContent;
          playlistParserRef.current = parser;
        }

        const result = parser(text, file.name);
        if (!result?.valid || !result.channels?.length) {
          setCustomPlaylist(null);
          setPlaylistStatus('Unsupported playlist');
          try {
            localStorage.removeItem(CUSTOM_PLAYLIST_KEY);
          } catch {
            // Ignore storage errors
          }
          if (!useOnlinePlaylistRef.current) {
            applyPlaylistData([], {});
          }
          return;
        }

        const nextCustom = {
          name: file.name,
          channels: result.channels,
          grouped: result.grouped
        };
        setCustomPlaylist(nextCustom);
        setPlaylistStatus(formatLoadedPlaylistStatus(file.name, result.channels.length));
        try {
          localStorage.setItem(CUSTOM_PLAYLIST_KEY, JSON.stringify(nextCustom));
        } catch {
          // Ignore quota limits for oversized playlists while keeping session copy
        }

        if (!useOnlinePlaylistRef.current) {
          applyPlaylistData(result.channels, result.grouped);
        }
      } catch (err) {
        console.error('Failed to read custom playlist:', err);
        setCustomPlaylist(null);
        setPlaylistStatus('Unsupported playlist');
        if (!useOnlinePlaylistRef.current) {
          applyPlaylistData([], {});
        }
      }
    },
    [applyPlaylistData]
  );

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

  const handleSubtitleChange = useCallback(val => {
    playerRef.current?.setSubtitleTrack(val);
    const parsed = parseInt(val, 10);
    setStreamMeta(prev => ({
      ...prev,
      activeSubtitleId: Number.isFinite(parsed) ? parsed : -1
    }));
  }, []);

  const handleMountSubtitleContainer = useCallback(el => {
    subtitleContainerRef.current = el;
    playerRef.current?.setSubtitleContainer(el);
  }, []);

  const handleDismissWarning = useCallback(() => setPlayerWarning(''), []);

  const handleOpenCardNav = useCallback(mode => {
    clearTimeout(cardNavCloseTimerRef.current);
    setCardNavMode(mode);
    setCardNavOpen(true);
    const live = playerRef.current?.getLiveTelemetry?.({ includeRealtime: mode === 'media' });
    if (live) {
      setPlaybackInfo(prev => (shallowEqualObj(prev, live) ? prev : live));
    }
  }, []);

  const handleCardNavOpenChange = useCallback(nextOpen => {
    setCardNavOpen(nextOpen);
    clearTimeout(cardNavCloseTimerRef.current);
    if (!nextOpen) {
      cardNavCloseTimerRef.current = setTimeout(() => {
        setCardNavMode(null);
      }, 280);
    }
  }, []);

  // Refresh live telemetry (only poll frequently when detailed media CardNav is open)
  useEffect(() => {
    if (!activeChannel) return undefined;
    const isMediaModalOpen = cardNavMode === 'media' && cardNavOpen;
    const ms = isMediaModalOpen ? 500 : 3500;
    const id = setInterval(() => {
      const next = playerRef.current?.getLiveTelemetry?.({
        includeRealtime: isMediaModalOpen
      });
      if (next) {
        setPlaybackInfo(prev => (shallowEqualObj(prev, next) ? prev : next));
      }
    }, ms);
    return () => clearInterval(id);
  }, [activeChannel, cardNavMode, cardNavOpen]);

  useEffect(() => () => clearTimeout(cardNavCloseTimerRef.current), []);

  const handleCloseLeftMobile = useCallback(() => setLeftOpenMobile(false), []);

  const themeBadge =
    themeMode === 'system' ? 'Auto' : themeMode === 'dark' ? 'Dark' : 'Light';
  const accentColor = resolvedTheme === 'light' ? '#228b22' : '#98ff98';

  const {
    audioTracks = [],
    subtitleTracks = [],
    qualities = [],
    activeAudioId = -1,
    activeQualityId = -1,
    activeSubtitleId = -1,
    currentQuality = 'auto'
  } = streamMeta || {};

  const cardNavItems = useMemo(() => {
    if (!cardNavMode) return [];

    if (cardNavMode === 'resolution') {
      const links =
        qualities.length > 0
          ? [
              {
                key: 'auto',
                label: 'Auto (Adaptive)',
                active: currentQuality === 'auto' || activeQualityId === -1,
                value:
                  currentQuality === 'auto' || activeQualityId === -1
                    ? playbackInfo?.resolution || 'Active'
                    : undefined,
                onSelect: () => handleQualityChange('auto')
              },
              ...qualities.map(q => {
                const isAct = currentQuality !== 'auto' && activeQualityId === q.id;
                return {
                  key: String(q.id),
                  label: q.name,
                  active: isAct,
                  value: isAct ? 'Active' : undefined,
                  onSelect: () => handleQualityChange(String(q.id))
                };
              })
            ]
          : [
              {
                key: 'source',
                label: playbackInfo?.resolution
                  ? `Source (${playbackInfo.resolution})`
                  : 'Source Quality',
                active: true,
                value: 'Active',
                onSelect: () => {}
              }
            ];

      return [
        {
          label: 'Supported Resolutions',
          description: 'Choose playback resolution for this channel',
          links
        }
      ];
    }

    if (cardNavMode === 'language') {
      const links =
        audioTracks.length > 0
          ? audioTracks.map((track, idx) => {
              const label = formatAudioTrackLabel(track, idx, audioTracks.length);
              const isAct = activeAudioId >= 0 ? activeAudioId === track.id : idx === 0;
              return {
                key: String(track.id),
                label,
                active: isAct,
                value: isAct ? 'Active' : undefined,
                onSelect: () => handleAudioChange(String(track.id))
              };
            })
          : [
              {
                key: 'default',
                label: formatAudioTrackLabel(
                  { language: playbackInfo?.audioLanguage, name: '' },
                  0,
                  1
                ),
                active: true,
                value: 'Active',
                onSelect: () => {}
              }
            ];

      return [
        {
          label: 'Audio Tracks',
          description: 'Select an audio language reported by this channel',
          links
        }
      ];
    }

    const activeTrackIdx = audioTracks.findIndex(t => t.id === activeAudioId);
    const activeTrackObj =
      activeTrackIdx >= 0
        ? audioTracks[activeTrackIdx]
        : audioTracks[0] || { language: playbackInfo?.audioLanguage, name: '' };
    const activeLangText = formatAudioTrackLabel(
      activeTrackObj,
      activeTrackIdx >= 0 ? activeTrackIdx : 0,
      Math.max(1, audioTracks.length)
    );

    return [
      {
        label: 'Video',
        description: 'Live video decoder, DRM & stream telemetry',
        links: [
          {
            key: 'v-codec',
            label: 'Codec',
            value: playbackInfo?.videoCodec || formatShortCodec(playbackInfo?.videoCodec, 'video'),
            readOnly: true
          },
          {
            key: 'v-res',
            label: 'Resolution',
            value: playbackInfo?.resolution || '—',
            readOnly: true
          },
          {
            key: 'v-dec',
            label: 'Decoder',
            value: playbackInfo?.videoDecoder || 'Auto',
            readOnly: true
          },
          {
            key: 'v-drm',
            label: 'DRM Status',
            value: playbackInfo?.drmStatus || 'Not Active',
            readOnly: true
          },
          {
            key: 'v-fps',
            label: 'FPS (Live)',
            value: playbackInfo?.liveFps || playbackInfo?.fps || '—',
            readOnly: true
          },
          {
            key: 'v-rate',
            label: 'Bitrate',
            value: playbackInfo?.videoBitrate || '—',
            readOnly: true
          },
          {
            key: 'v-buf',
            label: 'Unplayed Buffer',
            value: playbackInfo?.bufferLength || '0.0 s',
            readOnly: true
          }
        ]
      },
      {
        label: 'Audio',
        description: 'Live audio codec, decoder & buffer telemetry',
        links: [
          {
            key: 'a-codec',
            label: 'Codec',
            value: playbackInfo?.audioCodec || formatShortCodec(playbackInfo?.audioCodec, 'audio'),
            readOnly: true
          },
          {
            key: 'a-lang',
            label: 'Language',
            value: activeLangText,
            readOnly: true
          },
          {
            key: 'a-dec',
            label: 'Decoder',
            value: playbackInfo?.audioDecoder || 'Auto',
            readOnly: true
          },
          {
            key: 'a-drm',
            label: 'DRM Status',
            value: playbackInfo?.drmStatus || 'Not Active',
            readOnly: true
          },
          {
            key: 'a-rate',
            label: 'Bitrate',
            value: playbackInfo?.audioBitrate || '—',
            readOnly: true
          },
          {
            key: 'a-ch',
            label: 'Channels',
            value: playbackInfo?.audioChannels || 'Stereo',
            readOnly: true
          },
          {
            key: 'a-sr',
            label: 'Sample Rate',
            value: playbackInfo?.audioSampleRate || '—',
            readOnly: true
          },
          {
            key: 'a-buf',
            label: 'Unplayed Buffer',
            value: playbackInfo?.bufferLength || '0.0 s',
            readOnly: true
          }
        ]
      }
    ];
  }, [
    cardNavMode,
    qualities,
    currentQuality,
    activeQualityId,
    audioTracks,
    activeAudioId,
    playbackInfo,
    handleQualityChange,
    handleAudioChange
  ]);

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
              audioTracks.map((track, idx) => (
                <option key={track.id} value={String(track.id)}>
                  {formatAudioTrackLabel(track, idx, audioTracks.length)}
                </option>
              ))
            ) : (
              <option value="default">Default Track</option>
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
        label: 'Minimum Buffer',
        render: (
          <div className="sm-buffer-control">
            <label htmlFor="min-buffer-input" className="sm-buffer-label">
              Minimum buffer:
            </label>
            <div className="sm-buffer-input-group">
              <input
                id="min-buffer-input"
                type="number"
                min={5}
                max={60}
                step={1}
                inputMode="numeric"
                className="sm-buffer-input"
                value={minBufferInput}
                onChange={handleMinBufferInputChange}
                onBlur={handleMinBufferBlur}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                aria-label="Minimum buffer in seconds (5 to 60)"
              />
              <span className="sm-buffer-unit">Seconds</span>
            </div>
          </div>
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
      },
      {
        label: 'Playlist',
        render: (
          <div className="sm-playlist-controls">
            <button
              type="button"
              id="online-playlist-toggle"
              className={`glass-toggle-row ${useOnlinePlaylist ? 'is-on' : ''}`}
              aria-pressed={useOnlinePlaylist}
              onClick={handleOnlinePlaylistToggle}
            >
              <div className="toggle-row-text">
                <span className="toggle-row-title">Online vendor playlist</span>
                <span className="toggle-row-sub" id="online-playlist-status">
                  {useOnlinePlaylist ? 'ON' : 'OFF'}
                </span>
              </div>
              <span className="toggle-switch" aria-hidden="true">
                <span className="toggle-thumb" />
              </span>
            </button>

            <div
              className={`sm-playlist-custom-group ${useOnlinePlaylist ? 'is-disabled' : ''}`}
              aria-disabled={useOnlinePlaylist}
            >
              <div className="sm-playlist-file-row">
                <span className="sm-playlist-file-label">Load your own playlist</span>
                <button
                  type="button"
                  id="custom-playlist-choose"
                  className="sm-playlist-choose-btn"
                  disabled={useOnlinePlaylist}
                  onClick={() => playlistFileInputRef.current?.click()}
                >
                  Choose
                </button>
                <input
                  ref={playlistFileInputRef}
                  id="custom-playlist-file-input"
                  type="file"
                  accept=".m3u,.m3u8,.json,.xml,application/json,text/xml,application/xml,audio/x-mpegurl,application/vnd.apple.mpegurl"
                  disabled={useOnlinePlaylist}
                  className="sm-playlist-file-input"
                  onChange={handleCustomPlaylistFileChange}
                />
              </div>

              <div
                id="custom-playlist-status"
                className={`sm-playlist-status ${
                  playlistStatus === 'Unsupported playlist' ? 'is-error' : ''
                }`}
              >
                {playlistStatus}
              </div>
            </div>
          </div>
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
      minBufferInput,
      useOnlinePlaylist,
      playlistStatus,
      handleAudioChange,
      handleQualityChange,
      handleMinBufferInputChange,
      handleMinBufferBlur,
      handleOnlinePlaylistToggle,
      handleCustomPlaylistFileChange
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
          <div className="player-container" id="player-container" ref={playerContainerRef}>
            <div className="player-stage">
              <video id="video" autoPlay playsInline />
              <VideoControls
                containerRef={playerContainerRef}
                activeChannelKey={activeChannel?.id || activeChannel?.streamUrl || ''}
                qualities={qualities}
                currentQuality={currentQuality}
                activeQualityId={activeQualityId}
                onSelectQuality={handleQualityChange}
                subtitleTracks={subtitleTracks}
                activeSubtitleId={activeSubtitleId}
                onSelectSubtitle={handleSubtitleChange}
                warningMessage={playerWarning}
                onDismissWarning={handleDismissWarning}
                onMountSubtitleContainer={handleMountSubtitleContainer}
              />
              <div id="player-error-overlay" className="player-error-overlay" style={{ display: 'none' }} />
            </div>
          </div>

          <NowPlayingBar
            activeChannel={activeChannel}
            isFavorite={Boolean(activeChannel && favorites.has(activeChannel.streamUrl))}
            onToggleFavorite={handleToggleFavorite}
            playbackInfo={playbackInfo}
            audioTracks={audioTracks}
            activeAudioId={activeAudioId}
            onOpenCardNav={handleOpenCardNav}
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

      {cardNavMode && (
        <div
          className="cardnav-overlay-backdrop"
          onMouseDown={e => {
            if (e.target === e.currentTarget) handleCardNavOpenChange(false);
          }}
        >
          <CardNav
            key={cardNavMode}
            logo={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <img
                  src="https://github.com/hasan-psl/Leaf-TV/blob/main/resources/logo/logo.png?raw=true"
                  alt=""
                  style={{ height: '22px', width: 'auto' }}
                />
                <span>{activeChannel?.title || 'Stream Telemetry'}</span>
              </span>
            }
            logoAlt="Leaf-TV"
            items={cardNavItems}
            cta={{
              label: 'Close',
              onClick: () => handleCardNavOpenChange(false)
            }}
            theme={resolvedTheme}
            surface="glass"
            openOn="click"
            cardEffect="rise"
            stagger={0.12}
            bounce={0.35}
            speed={1}
            cardHeight={cardNavMode === 'media' ? 230 : 176}
            maxWidth={cardNavMode === 'media' ? 760 : 460}
            accentColor={accentColor}
            menuLabel={true}
            intro={true}
            open={cardNavOpen}
            onOpenChange={handleCardNavOpenChange}
            ariaLabel="Stream Options Card Navigation"
          />
        </div>
      )}
    </>
  );
}
