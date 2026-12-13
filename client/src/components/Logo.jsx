import { Link } from 'react-router-dom';

export default function Logo({ className = '', dark = false }) {
  return (
    <Link
      to="/"
      aria-label="NOVAMART home"
      className={`group inline-flex items-center gap-2 ${className}`}
    >
      <span
        className={`grid h-9 w-9 place-items-center rounded-[10px] font-display text-[15px] font-extrabold ${
          dark ? 'bg-white text-ink' : 'bg-ink text-white'
        }`}
      >
        N
      </span>
      <span className={`font-display text-[19px] font-extrabold tracking-[0.04em] ${dark ? 'text-white' : 'text-ink'}`}>
        NOVAMART
      </span>
    </Link>
  );
}
