import { Link, useLocation } from 'react-router-dom';
import { ArrowUp, Instagram, Twitter, Youtube, Facebook, Github, ShieldCheck, Truck, RotateCcw, Headphones } from 'lucide-react';
import Logo from './Logo';
import Newsletter from './Newsletter';

const columns = [
  {
    title: 'Shop',
    links: [
      ['All products', '/shop'],
      ['New arrivals', '/new-arrivals'],
      ['Best sellers', '/best-sellers'],
      ['Deals', '/deals'],
      ['Brands', '/brands'],
    ],
  },
  {
    title: 'Help',
    links: [
      ['Contact us', '/contact'],
      ['FAQ', '/faq'],
      ['Shipping policy', '/shipping-policy'],
      ['Return policy', '/return-policy'],
      ['Track order', '/account/orders'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['About NOVAMART', '/about'],
      ['Careers', '/about#careers'],
      ['Privacy policy', '/privacy-policy'],
      ['Terms of service', '/terms'],
    ],
  },
];

export function PaymentIcons() {
  const methods = [
    { label: 'VISA', className: 'text-[#1A1F71]' },
    { label: 'MC', className: 'text-[#EB001B]' },
    { label: 'UPI', className: 'text-[#0B7A3B]' },
    { label: 'RuPay', className: 'text-[#0C4C8A]' },
    { label: 'COD', className: 'text-ink' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Accepted payment methods">
      {methods.map((m) => (
        <span
          key={m.label}
          className={`rounded border border-line bg-white px-2 py-1 text-[10px] font-bold tracking-wide ${m.className}`}
        >
          {m.label}
        </span>
      ))}
    </div>
  );
}

export function TrustStrip() {
  const items = [
    { icon: Truck, title: 'Free shipping', text: 'On orders above ₹999' },
    { icon: RotateCcw, title: 'Easy 7 day returns', text: 'No questions asked' },
    { icon: ShieldCheck, title: 'Secure payments', text: 'Encrypted checkout' },
    { icon: Headphones, title: 'Support 10–7', text: 'Real people, real answers' },
  ];
  return (
    <section className="border-y border-line bg-canvas">
      <div className="container-page grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
        {items.map((i) => (
          <div key={i.title} className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-ink">
              <i.icon size={18} />
            </span>
            <div>
              <p className="text-[13px] font-semibold">{i.title}</p>
              <p className="text-[12px] text-muted">{i.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Footer() {
  const year = new Date().getFullYear();
  const { pathname } = useLocation();
  const quiet =
    ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/checkout'].some(
      (p) => pathname === p || pathname.startsWith(`${p}/`)
    );
  return (
    <>
      {!quiet && (
        <div className="pt-12 md:pt-16">
          <Newsletter />
        </div>
      )}

      <footer className="mt-12 border-t border-brand/15 bg-[#F7F5FF]">
        <div className="container-page grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-[13px] leading-6 text-muted">
              A considered store for fashion, technology, beauty and home. Small catalog, good products,
              honest prices.
            </p>
            <div className="mt-5 flex gap-2">
              {[
                [Instagram, 'Instagram', '#'],
                [Twitter, 'Twitter', '#'],
                [Youtube, 'YouTube', '#'],
                [Facebook, 'Facebook', '#'],
                [Github, 'GitHub', 'https://github.com/prince53454'],
              ].map(([Icon, label, href]) => (
                <a
                  key={label}
                  href={href}
                  target={href === '#' ? undefined : '_blank'}
                  rel={href === '#' ? undefined : 'noopener noreferrer'}
                  aria-label={label}
                  className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand"
                >
                  <Icon size={15} />
                </a>
              ))}
            </div>
            <div className="mt-5">
              <PaymentIcons />
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand/75">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="text-[13px] text-ink/75 transition hover:text-brand">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div>
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-brand/75">Get in touch</p>
            <p className="text-[13px] leading-6 text-ink/75">
              support@novamart.example
              <br />
              +91 80 4000 1200
              <br />
              Mon–Sun, 10:00–19:00 IST
            </p>
            <label htmlFor="country" className="mb-1.5 mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Country
            </label>
            <select id="country" className="h-10 w-full rounded-lg border border-brand/20 bg-white px-3 text-[13px]">
              <option>India (INR ₹)</option>
            </select>
          </div>
        </div>

        <div className="border-t border-brand/10">
          <div className="container-page flex flex-col items-center justify-between gap-3 py-5 sm:flex-row">
            <p className="text-[12px] text-muted">
              © {year} NOVAMART. A demonstration store. Prices and products are illustrative.
            </p>
            <div className="flex items-center gap-4">
              <Link to="/privacy-policy" className="text-[12px] text-muted transition hover:text-brand">
                Privacy
              </Link>
              <Link to="/terms" className="text-[12px] text-muted transition hover:text-brand">
                Terms
              </Link>
              <button
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-ink transition hover:text-brand"
              >
                Back to top <ArrowUp size={13} />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
