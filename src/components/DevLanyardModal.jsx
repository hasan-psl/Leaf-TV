import { useCallback, useEffect, useMemo, useState } from 'react';
import Lanyard from './Lanyard';
import { getDevCardArt } from '../utils/devCardArt';

const POPOUT_DURATION_MS = 260;

/**
 * Full-screen 3D developer badge popup overlay using React Bits <Lanyard />.
 * Clicking anywhere outside the lanyard triggers a smooth pop-out dismiss.
 */
export default function DevLanyardModal({ open, isMobile = false, onClose }) {
  const [closing, setClosing] = useState(false);

  const art = useMemo(() => (open ? getDevCardArt() : null), [open]);

  const requestClose = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, POPOUT_DURATION_MS);
  }, [closing, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, requestClose]);

  if (!open || !art) return null;

  return (
    <div
      className={`dev-lanyard-modal ${closing ? 'is-closing' : 'is-open'}`}
      role="dialog"
      aria-modal="true"
      aria-label="Developer Badge — Hasan Imroz"
    >
      <div className="dev-lanyard-stage">
        <Lanyard
          frontImage={art.frontImage}
          backImage={art.backImage}
          strapImage={art.strapImage}
          cardColor="#0d121d"
          strapColor="#0d131d"
          orientation="portrait"
          finish="holographic"
          cornerRadius={0.32}
          size={isMobile ? 0.52 : 0.56}
          anchor="center"
          strapLength={isMobile ? 0.36 : 0.44}
          strapWidth={0.7}
          metal="silver"
          gravity={1}
          damping={0.45}
          elasticity={0.55}
          breeze={0.55}
          interactive={true}
          intro={true}
          haptics={true}
          onBackgroundClick={requestClose}
        />
      </div>

      <div className="dev-lanyard-hud">
        <span className="dev-lanyard-hint">
          {isMobile
            ? 'Drag & stretch • Tap card to flip • Tap outside to close'
            : 'Drag & stretch • Click card to flip • Click outside to dismiss'}
        </span>
        <a
          href="https://github.com/hasan-psl"
          target="_blank"
          rel="noopener noreferrer"
          className="dev-lanyard-github"
          onClick={e => e.stopPropagation()}
        >
          github.com/hasan-psl ↗
        </a>
      </div>
    </div>
  );
}
