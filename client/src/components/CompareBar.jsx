import { Link, useLocation } from 'react-router-dom';
import { X, GitCompareArrows } from 'lucide-react';
import { useCompare } from '../context/CompareContext';

export default function CompareBar() {
  const { items, count, remove, clear } = useCompare();
  const { pathname } = useLocation();

  if (count === 0 || pathname === '/compare') return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[70] border-t border-line bg-white/95 backdrop-blur">
      <div className="container-page flex items-center gap-3 py-3">
        <span className="hidden items-center gap-1.5 text-[12px] font-semibold sm:flex">
          <GitCompareArrows size={15} /> Compare
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
          {items.map((i) => (
            <span key={i.id} className="relative shrink-0">
              <img src={i.image} alt={i.name} className="h-11 w-11 rounded-lg border border-line object-cover" />
              <button
                onClick={() => remove(i.id)}
                aria-label={`Remove ${i.name} from compare`}
                className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-ink text-white"
              >
                <X size={10} />
              </button>
            </span>
          ))}
        </div>
        <button onClick={clear} className="text-[12px] font-medium text-muted hover:text-ink">
          Clear
        </button>
        <Link to="/compare" className="btn-primary btn-sm shrink-0">
          Compare ({count})
        </Link>
      </div>
    </div>
  );
}
