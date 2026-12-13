import { Link } from 'react-router-dom';
import { EmptySearchArt } from '../components/Illustrations';

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
      <EmptySearchArt className="w-56" />
      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Error 404</p>
      <h1 className="mt-2 text-[30px] font-bold md:text-[38px]">This page does not exist</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted">
        The link may be old, or the product may have sold out and been removed from the catalog.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link to="/" className="btn-primary">
          Go home
        </Link>
        <Link to="/shop" className="btn-secondary">
          Browse the shop
        </Link>
      </div>
    </div>
  );
}
