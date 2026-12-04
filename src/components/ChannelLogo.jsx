import { memo, useState, useEffect } from 'react';

/**
 * Renders a channel logo inside a frosted glass well, gracefully falling back
 * to a clean initial/leaf badge if the image is missing or fails to load.
 */
function ChannelLogo({ src, title, size = 34, className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initial = (title || 'TV').trim().charAt(0).toUpperCase();

  return (
    <div
      className={`channel-logo-well ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden="true"
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          className="channel-logo-img"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="channel-logo-fallback">{initial}</span>
      )}
    </div>
  );
}

export default memo(ChannelLogo);
