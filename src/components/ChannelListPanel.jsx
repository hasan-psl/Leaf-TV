import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import GlassSurface from './GlassSurface';
import GooeyNav from './GooeyNav';
import FluidGlass from './FluidGlass';
import ChannelLogo from './ChannelLogo';

const DROPLET_COLORS_DARK = ['#98ff98', '#64d6a2', '#b0ffb0'];
const DROPLET_COLORS_LIGHT = ['#228b22', '#2ea32e', '#64d6a2'];
const MAGNETIC_TARGETS =
  '.category-gooey-nav [data-gooey-index], .channel-gooey-nav [data-gooey-index], .channel-unmatched-btn';

/**
 * Left sidebar channel browser wrapped in GlassSurface, using GooeyNav for
 * selection transitions and magnetic FluidGlass for cursor-following hover.
 */
function ChannelListPanel({
  grouped,
  totalCount,
  activeChannel,
  onSelectChannel,
  searchQuery,
  onSearchChange,
  favorites,
  onToggleFavorite,
  theme = 'dark',
  ecoMode,
  isTouchDevice = false,
  isOpenMobile,
  onCloseMobile
}) {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'favorites'
  const [selectedCategory, setSelectedCategory] = useState('All');

  const deferredSearch = useDeferredValue(searchQuery);
  const normalizedQuery = deferredSearch.trim().toLowerCase();
  const hasRawQuery = searchQuery.trim().length > 0;
  const isLight = theme === 'light';

  const pillColor = isLight ? '#228b22' : '#98ff98';
  const pillTextColor = isLight ? '#ffffff' : '#0b0d14';
  const dropletColors = isLight ? DROPLET_COLORS_LIGHT : DROPLET_COLORS_DARK;
  const fluidTintColor = isLight ? '#228b22' : '#98ff98';

  // Categories available under the current filterMode + searchQuery
  const availableCategories = useMemo(() => {
    const cats = [];
    for (const [category, items] of Object.entries(grouped || {})) {
      const matched = items.filter(ch => {
        if (filterMode === 'favorites' && !favorites.has(ch.streamUrl)) {
          return false;
        }
        if (normalizedQuery) {
          return (
            ch.title.toLowerCase().includes(normalizedQuery) ||
            category.toLowerCase().includes(normalizedQuery)
          );
        }
        return true;
      });
      if (matched.length > 0) {
        cats.push({ name: category, count: matched.length, items: matched });
      }
    }
    return cats;
  }, [grouped, filterMode, favorites, normalizedQuery]);

  const effectiveCategory = useMemo(() => {
    if (selectedCategory === 'All') return 'All';
    return availableCategories.some(c => c.name === selectedCategory)
      ? selectedCategory
      : 'All';
  }, [selectedCategory, availableCategories]);

  const totalMatchingCount = useMemo(
    () => availableCategories.reduce((sum, c) => sum + c.count, 0),
    [availableCategories]
  );

  // Flat visible channels for the active category + filter + search
  const visibleChannels = useMemo(() => {
    const list = [];
    for (const cat of availableCategories) {
      if (effectiveCategory !== 'All' && cat.name !== effectiveCategory) continue;
      for (const ch of cat.items) {
        list.push(ch);
      }
    }
    return list;
  }, [availableCategories, effectiveCategory]);

  const activeChannelIndex = useMemo(() => {
    if (!activeChannel) return -1;
    return visibleChannels.findIndex(ch =>
      ch.id && activeChannel.id
        ? ch.id === activeChannel.id
        : ch.streamUrl === activeChannel.streamUrl
    );
  }, [visibleChannels, activeChannel]);

  const hasActiveFilter =
    filterMode === 'favorites' ||
    effectiveCategory !== 'All' ||
    normalizedQuery.length > 0;

  // GooeyNav #1: Filter Mode (All / Favorites)
  const filterNavItems = useMemo(
    () => [
      { label: 'All' },
      {
        label: favorites.size > 0 ? `Favorites (${favorites.size})` : 'Favorites',
        icon: <span className="fav-tab-heart" aria-hidden="true">♥</span>
      }
    ],
    [favorites.size]
  );

  // GooeyNav #2: Category Pills
  const categoryNavItems = useMemo(() => {
    if (availableCategories.length <= 1) return [];
    return [
      { label: `All (${totalMatchingCount})`, key: 'All' },
      ...availableCategories.map(cat => ({
        label: `${cat.name} (${cat.count})`,
        key: cat.name
      }))
    ];
  }, [availableCategories, totalMatchingCount]);

  const categoryActiveIndex = useMemo(() => {
    const idx = categoryNavItems.findIndex(item => item.key === effectiveCategory);
    return idx >= 0 ? idx : 0;
  }, [categoryNavItems, effectiveCategory]);

  const handleFilterChange = useCallback(
    index => setFilterMode(index === 0 ? 'all' : 'favorites'),
    []
  );

  const handleCategoryChange = useCallback(
    (_, item) => setSelectedCategory(item.key),
    []
  );

  const handleChannelChange = useCallback(
    index => onSelectChannel(visibleChannels[index]),
    [onSelectChannel, visibleChannels]
  );

  // Helper to render favorite toggle chip inside channel rows
  const renderFavChip = channel => {
    const isFav = favorites.has(channel.streamUrl);
    return (
      <span
        role="button"
        tabIndex={0}
        className={`gooey-channel-fav ${isFav ? 'favorited' : ''}`}
        aria-label={
          isFav
            ? `Remove ${channel.title} from favorites`
            : `Add ${channel.title} to favorites`
        }
        aria-pressed={isFav}
        onClick={e => {
          e.stopPropagation();
          onToggleFavorite(channel);
        }}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite(channel);
          }
        }}
      >
        {isFav ? '♥' : '♡'}
      </span>
    );
  };

  // GooeyNav #3: Channel Items
  const channelNavItems = useMemo(
    () =>
      visibleChannels.map(channel => ({
        icon: <ChannelLogo src={channel.logo} title={channel.title} size={28} />,
        label: (
          <span className="gooey-channel-row-content">
            <span className="gooey-channel-text">
              <span className="gooey-channel-title">{channel.title}</span>
              {(effectiveCategory === 'All' || normalizedQuery) && (
                <span className="gooey-channel-cat">{channel.category}</span>
              )}
            </span>
            {renderFavChip(channel)}
          </span>
        )
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleChannels, effectiveCategory, normalizedQuery, favorites]
  );

  const interactiveAreaContent = (
    <>
      {categoryNavItems.length > 0 && (
        <div className="category-section">
          <div className="category-gooey-wrap">
            <GooeyNav
              items={categoryNavItems}
              activeIndex={categoryActiveIndex}
              onChange={handleCategoryChange}
              theme={theme}
              color={pillColor}
              activeTextColor={pillTextColor}
              colors={dropletColors}
              size="sm"
              frame={true}
              particleCount={ecoMode ? 0 : isTouchDevice ? 6 : 10}
              spread={isTouchDevice ? 24 : 40}
              animationTime={ecoMode ? 120 : isTouchDevice ? 320 : 460}
              timeVariance={ecoMode ? 0 : isTouchDevice ? 100 : 180}
              gooeyness={0.5}
              wobble={ecoMode ? 0 : isTouchDevice ? 0.25 : 0.4}
              hoverEffect={false}
              className="category-gooey-nav"
            />
          </div>
        </div>
      )}

      <div className="panel-scroll" id="channel-list-container">
        {totalCount === 0 ? (
          <div className="panel-empty-state">
            <div className="panel-empty-icon">🍃</div>
            <p>Loading playlist...</p>
          </div>
        ) : visibleChannels.length === 0 ? (
          <div className="panel-empty-state">
            <div className="panel-empty-icon">
              {filterMode === 'favorites' && !normalizedQuery ? '♡' : '⌕'}
            </div>
            <p>
              {filterMode === 'favorites' && !normalizedQuery
                ? 'No favorite channels yet. Click ♡ on any channel to pin it here.'
                : 'No channels match your current filter.'}
            </p>
            <button
              type="button"
              className="panel-reset-btn"
              onClick={() => {
                setFilterMode('all');
                setSelectedCategory('All');
                onSearchChange('');
              }}
            >
              Reset Filters
            </button>
          </div>
        ) : activeChannelIndex >= 0 ? (
          <GooeyNav
            items={channelNavItems}
            activeIndex={activeChannelIndex}
            onChange={handleChannelChange}
            theme={theme}
            color={pillColor}
            activeTextColor={pillTextColor}
            colors={dropletColors}
            size="sm"
            frame={false}
            particleCount={ecoMode ? 0 : isTouchDevice ? 6 : 10}
            spread={isTouchDevice ? 24 : 36}
            animationTime={ecoMode ? 120 : isTouchDevice ? 320 : 450}
            timeVariance={ecoMode ? 0 : isTouchDevice ? 100 : 180}
            gooeyness={0.48}
            wobble={ecoMode ? 0 : isTouchDevice ? 0.25 : 0.4}
            hoverEffect={false}
            className="channel-gooey-nav"
          />
        ) : (
          <ul className="channel-list channel-list--unmatched">
            {visibleChannels.map(channel => (
              <li
                key={`${channel.category}-${channel.streamUrl}-${channel.title}`}
                className="channel-unmatched-item"
              >
                <button
                  type="button"
                  className="channel-unmatched-btn"
                  onClick={() => onSelectChannel(channel)}
                >
                  <ChannelLogo src={channel.logo} title={channel.title} size={28} />
                  <span className="gooey-channel-row-content">
                    <span className="gooey-channel-text">
                      <span className="gooey-channel-title">{channel.title}</span>
                      {(effectiveCategory === 'All' || normalizedQuery) && (
                        <span className="gooey-channel-cat">{channel.category}</span>
                      )}
                    </span>
                    {renderFavChip(channel)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );

  return (
    <aside
      className={`sidebar-left ${isOpenMobile ? 'open' : ''}`}
      id="sidebar-left"
      aria-label="Channel List"
    >
      <GlassSurface
        width="100%"
        height="100%"
        borderRadius={22}
        borderWidth={0.06}
        blur={10}
        displace={0}
        distortionScale={-140}
        redOffset={0}
        greenOffset={8}
        blueOffset={16}
        backgroundOpacity={0.14}
        saturation={1.2}
        refraction={!ecoMode && !isTouchDevice}
        className="panel-glass-surface"
      >
        <div className="panel-shell">
          <div className="panel-header">
            <div className="panel-header-top">
              <div className="panel-title-group">
                <span className="panel-live-dot" aria-hidden="true" />
                <h2 className="panel-title">Channels</h2>
                <span className="panel-count-pill">
                  {hasActiveFilter
                    ? `${visibleChannels.length}/${totalCount}`
                    : totalCount}
                </span>
              </div>
              <button
                type="button"
                className="panel-mobile-close"
                onClick={onCloseMobile}
                aria-label="Close channel list"
              >
                ✕
              </button>
            </div>

            {/* Filter Mode GooeyNav */}
            <GooeyNav
              items={filterNavItems}
              activeIndex={filterMode === 'all' ? 0 : 1}
              onChange={handleFilterChange}
              theme={theme}
              color={pillColor}
              activeTextColor={pillTextColor}
              colors={dropletColors}
              size="sm"
              frame={true}
              particleCount={ecoMode ? 0 : isTouchDevice ? 6 : 10}
              spread={isTouchDevice ? 24 : 38}
              animationTime={ecoMode ? 120 : isTouchDevice ? 320 : 450}
              timeVariance={ecoMode ? 0 : isTouchDevice ? 100 : 180}
              gooeyness={0.55}
              wobble={ecoMode ? 0 : isTouchDevice ? 0.25 : 0.4}
              hoverEffect={!ecoMode && !isTouchDevice}
              className="filter-gooey-nav"
            />

            {hasRawQuery && (
              <div className="search-filter-chip">
                <span className="search-filter-text">
                  Filter: &ldquo;{searchQuery.trim()}&rdquo;
                </span>
                <button
                  type="button"
                  className="search-filter-clear"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear channel search"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          <div className="panel-interactive-area">
            {!ecoMode && !isTouchDevice ? (
              <FluidGlass
                text=""
                background="transparent"
                shape="pill"
                size={270}
                refraction={1.15}
                dispersion={0.5}
                reflection={1.25}
                frost={0.2}
                color={fluidTintColor}
                tint={0.26}
                shadow={0.32}
                elevation={0.38}
                interaction="follow"
                smoothness={0.32}
                wobble={0.85}
                spin={0}
                idle={false}
                morphOnClick={false}
                intro={false}
                maxDevicePixelRatio={1.5}
                magneticSelector={MAGNETIC_TARGETS}
                magneticPull={0.12}
                hoverOnly={true}
                className="channel-fluid-glass"
              >
                {interactiveAreaContent}
              </FluidGlass>
            ) : (
              interactiveAreaContent
            )}
          </div>
        </div>
      </GlassSurface>
    </aside>
  );
}

export default memo(ChannelListPanel);
