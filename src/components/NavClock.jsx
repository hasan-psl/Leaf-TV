import { memo, useEffect, useState } from 'react';

function formatClock() {
  const now = new Date();
  let timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  });
  timeStr = timeStr.replace(/:/g, ' : ');

  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const weekday = now.toLocaleDateString('en-US', { weekday: 'long' });

  return {
    time: timeStr,
    date: `${day}-${month}-${year} - ${weekday}`
  };
}

/**
 * Isolated live clock component so 1-second ticks never re-render
 * the sidebar panels or GooeyNav animations.
 */
function NavClock() {
  const [clock, setClock] = useState(formatClock);

  useEffect(() => {
    const timer = setInterval(() => setClock(formatClock()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div id="nav-clock" className="nav-clock">
      <div id="nav-clock-time" className="nav-clock-time">
        {clock.time}
      </div>
      <div id="nav-clock-date" className="nav-clock-date">
        {clock.date}
      </div>
    </div>
  );
}

export default memo(NavClock);
