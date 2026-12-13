import { useEffect, useState } from 'react';

function diff(target) {
  const ms = new Date(target).getTime() - Date.now();
  if (!target || Number.isNaN(ms)) return null;
  if (ms <= 0) return { hours: 0, minutes: 0, seconds: 0, days: 0, ended: true };
  const total = Math.floor(ms / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    ended: false,
  };
}

export default function Countdown({ endsAt, compact = false }) {
  const [time, setTime] = useState(() => diff(endsAt));

  useEffect(() => {
    setTime(diff(endsAt));
    const id = setInterval(() => setTime(diff(endsAt)), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (!time) return null;
  if (time.ended)
    return <span className="text-[12px] font-semibold text-danger">Sale ended</span>;

  const cell = (v, label) => (
    <span className="flex flex-col items-center">
      <span
        className={`grid place-items-center rounded-lg font-display font-bold tabular-nums ${
          compact ? 'h-8 min-w-8 px-1.5 text-[13px]' : 'h-11 min-w-11 px-2 text-[17px]'
        } bg-ink text-white`}
      >
        {String(v).padStart(2, '0')}
      </span>
      {!compact && <span className="mt-1 text-[10px] uppercase tracking-[0.12em] text-muted">{label}</span>}
    </span>
  );

  return (
    <div className="flex items-center gap-1.5" role="timer" aria-live="off" aria-label="Time left in the sale">
      {time.days > 0 && (
        <>
          {cell(time.days, 'Days')}
          <span className="pb-1 font-bold text-muted">:</span>
        </>
      )}
      {cell(time.hours, 'Hrs')}
      <span className="pb-1 font-bold text-muted">:</span>
      {cell(time.minutes, 'Min')}
      <span className="pb-1 font-bold text-muted">:</span>
      {cell(time.seconds, 'Sec')}
    </div>
  );
}
