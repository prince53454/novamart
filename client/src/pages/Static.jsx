import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Clock, ChevronDown, Send, Check } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Spinner, Breadcrumbs } from '../components/ui';

function Page({ title, intro, children }) {
  return (
    <div className="container-page max-w-3xl py-10 md:py-14">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: title }]} />
      <h1 className="text-[30px] font-bold leading-tight md:text-[38px]">{title}</h1>
      {intro && <p className="mt-3 text-[14px] leading-7 text-muted">{intro}</p>}
      <div className="prose-sm mt-8 space-y-6 text-[14px] leading-7 text-ink/80">{children}</div>
      <p className="mt-10 text-[11.5px] text-muted">Last updated 12 December 2026. This is a demonstration store.</p>
    </div>
  );
}

function H2({ children }) {
  return <h2 className="!mt-8 font-display text-[18px] font-bold text-ink">{children}</h2>;
}

export function About() {
  return (
    <div>
      <section className="container-page py-12 md:py-16">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand">About us</p>
            <h1 className="mt-2 text-[32px] font-bold leading-tight md:text-[44px]">
              A small store with a long memory
            </h1>
            <p className="mt-4 text-[14px] leading-7 text-muted">
              NOVAMART started with a simple idea: a store should sell fewer things, describe them honestly
              and stand behind them. We carry fourteen labels across fashion, technology, beauty and home.
              Every product page lists real specifications, real stock and a real return window.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-4">
              {[
                ['24', 'products'],
                ['14', 'brands'],
                ['7', 'day returns'],
              ].map(([n, l]) => (
                <div key={l}>
                  <p className="font-display text-[26px] font-bold">{n}</p>
                  <p className="text-[11.5px] text-muted">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <img src="/images/hero/hero-1.jpg" alt="NOVAMART campaign" className="w-full rounded-2xl object-cover" />
        </div>
      </section>

      <section className="border-y border-line bg-canvas py-12 md:py-16">
        <div className="container-page grid gap-6 md:grid-cols-3">
          {[
            ['Choose well', 'We stock one good option per need instead of twenty average ones.'],
            ['Say it plainly', 'Specs, materials and stock numbers are real. No invented claims.'],
            ['Fix it fast', 'Seven day returns, pickup from your door, refund in five business days.'],
          ].map(([t, d]) => (
            <div key={t}>
              <p className="font-display text-[16px] font-bold">{t}</p>
              <p className="mt-1.5 text-[13px] leading-6 text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="careers" className="container-page py-12 md:py-16">
        <h2 className="font-display text-[24px] font-bold">Careers</h2>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-muted">
          We are a small team. Roles open when they open. If you write clean code, pack carefully or answer
          support tickets well, write to careers@novamart.example with a short note.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            ['Senior React Engineer', 'Remote · Full time'],
            ['Warehouse Operations Lead', 'Bengaluru · Full time'],
          ].map(([role, meta]) => (
            <div key={role} className="rounded-xl border border-line p-4">
              <p className="text-[13.5px] font-semibold">{role}</p>
              <p className="text-[12px] text-muted">{meta}</p>
              <a href="mailto:careers@novamart.example" className="mt-2 inline-block text-[12px] font-semibold text-brand">
                Apply now
              </a>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function Contact() {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: 'Order question', message: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    try {
      await api.post('/contact', form);
      setSent(true);
      setForm({ name: '', email: '', subject: 'Order question', message: '' });
      toast.success('Message sent. We reply within one business day.');
    } catch (err) {
      const e2 = apiError(err);
      setErrors(e2.fields || {});
      toast.error(e2.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container-page py-10 md:py-14">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact' }]} />
      <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          <h1 className="text-[30px] font-bold md:text-[38px]">Contact us</h1>
          <p className="mt-2 max-w-lg text-[13.5px] leading-6 text-muted">
            Questions about an order, a return or a product? Send a message and a person replies, not a bot.
          </p>

          <form onSubmit={submit} className="mt-6 grid max-w-xl gap-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="label">Your name</span>
                <input
                  className={`input ${errors.name ? 'input-error' : ''}`}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
                {errors.name && <span className="field-error">{errors.name}</span>}
              </label>
              <label className="block">
                <span className="label">Email address</span>
                <input
                  type="email"
                  className={`input ${errors.email ? 'input-error' : ''}`}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                {errors.email && <span className="field-error">{errors.email}</span>}
              </label>
            </div>
            <label className="block">
              <span className="label">Subject</span>
              <select className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                {['Order question', 'Return or refund', 'Product question', 'Payment issue', 'Something else'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Message</span>
              <textarea
                rows={5}
                className={`w-full rounded-xl border border-line p-3 text-[13.5px] focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 ${
                  errors.message ? 'border-danger' : ''
                }`}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Tell us what you need help with. Include an order number if you have one."
              />
              {errors.message && <span className="field-error">{errors.message}</span>}
            </label>
            <div className="flex items-center gap-3">
              <button className="btn-primary" disabled={loading}>
                {loading ? <Spinner /> : <><Send size={15} /> Send message</>}
              </button>
              {sent && (
                <span className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
                  <Check size={14} /> Message received
                </span>
              )}
            </div>
          </form>
        </div>

        <aside className="space-y-3">
          {[
            { icon: Mail, title: 'Email', lines: ['support@novamart.example', 'careers@novamart.example'] },
            { icon: Phone, title: 'Phone', lines: ['+91 80 4000 1200'] },
            { icon: Clock, title: 'Hours', lines: ['Monday to Sunday', '10:00 – 19:00 IST'] },
            { icon: MapPin, title: 'Office', lines: ['12 Residency Road', 'Bengaluru 560025, India'] },
          ].map((c) => (
            <div key={c.title} className="rounded-xl border border-line p-4">
              <p className="flex items-center gap-2 text-[12.5px] font-semibold">
                <c.icon size={15} className="text-muted" /> {c.title}
              </p>
              {c.lines.map((l) => (
                <p key={l} className="mt-1 text-[12.5px] text-muted">
                  {l}
                </p>
              ))}
            </div>
          ))}
          <Link to="/faq" className="btn-secondary btn-sm w-full">
            Read the FAQ first
          </Link>
        </aside>
      </div>
    </div>
  );
}

const FAQS = [
  {
    q: 'How long does delivery take?',
    a: 'Standard delivery takes 4 to 6 business days and costs ₹79. It is free on orders above ₹999. Express delivery takes 1 to 2 business days and costs ₹149. You can check your PIN code on any product page.',
  },
  {
    q: 'How do returns work?',
    a: 'You can request a return within 7 days of delivery from your account. The item must be unused and in its original packaging. We arrange a pickup and refund within 5 business days of receiving the item.',
  },
  {
    q: 'Which payment methods do you accept?',
    a: 'UPI, debit cards, credit cards and net banking through Razorpay, plus cash on delivery up to ₹20,000. Prepaid orders get an extra 3% off.',
  },
  {
    q: 'Is it safe to pay by card?',
    a: 'Card details are entered on the Razorpay checkout and are never sent to our servers. We store only a payment reference.',
  },
  {
    q: 'Can I change my delivery address after ordering?',
    a: 'If the order has not shipped, contact support with the order number and we will update it. After shipping, the address cannot change.',
  },
  {
    q: 'How do coupons work?',
    a: 'Enter the code in the cart. Each coupon has a minimum order value and may have a maximum discount. Only one coupon applies per order.',
  },
  {
    q: 'Do you ship outside India?',
    a: 'Not yet. We deliver to serviceable PIN codes in India only.',
  },
  {
    q: 'How do I know a review is real?',
    a: 'Only customers who bought the product through this store get a "verified purchase" label. Sample reviews in the demo catalog carry no such label.',
  },
];

export function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <div className="container-page max-w-3xl py-10 md:py-14">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]} />
      <h1 className="text-[30px] font-bold md:text-[38px]">Frequently asked questions</h1>
      <p className="mt-2 text-[13.5px] text-muted">Short answers to the questions we get most.</p>

      <div className="mt-7 divide-y divide-line rounded-2xl border border-line bg-white">
        {FAQS.map((f, i) => (
          <div key={f.q}>
            <button
              onClick={() => setOpen(open === i ? -1 : i)}
              aria-expanded={open === i}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="text-[13.5px] font-medium">{f.q}</span>
              <ChevronDown size={16} className={`shrink-0 text-muted transition ${open === i ? 'rotate-180' : ''}`} />
            </button>
            {open === i && <p className="px-5 pb-4 text-[13px] leading-6 text-muted">{f.a}</p>}
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-2xl bg-canvas p-5 text-center">
        <p className="text-[13px] font-semibold">Still stuck?</p>
        <p className="mt-1 text-[12.5px] text-muted">Our team answers email within one business day.</p>
        <Link to="/contact" className="btn-primary btn-sm mt-3">
          Contact support
        </Link>
      </div>
    </div>
  );
}

export function PrivacyPolicy() {
  return (
    <Page
      title="Privacy policy"
      intro="What we collect, why we collect it, and how long we keep it."
    >
      <H2>What we collect</H2>
      <p>
        Account details (name, email, phone), delivery addresses, order history, and technical data such as
        browser type and pages visited. Payment card details are collected by our payment processor, not by us.
      </p>
      <H2>Why we collect it</H2>
      <p>
        To create your account, deliver orders, process payments, handle returns, prevent fraud and send
        service messages. Marketing email is sent only when you opt in.
      </p>
      <H2>Cookies</H2>
      <p>
        We set one session cookie and one refresh cookie, both HttpOnly, plus a readable CSRF cookie used to
        protect form posts. We do not use advertising cookies.
      </p>
      <H2>Who we share data with</H2>
      <p>
        Payment processor (Razorpay), delivery partners (name, address, phone) and email providers. We do not
        sell personal data.
      </p>
      <H2>Retention</H2>
      <p>
        Order records are kept for 8 years for tax law. Account data is deleted 30 days after you request an
        account deletion, except records we must keep by law.
      </p>
      <H2>Your rights</H2>
      <p>
        You can access, correct, export or delete your data. Write to privacy@novamart.example and we respond
        within 30 days.
      </p>
    </Page>
  );
}

export function Terms() {
  return (
    <Page title="Terms of service" intro="The agreement between you and NOVAMART when you use this store.">
      <H2>Using the store</H2>
      <p>
        You must be 18 or older to place an order. Keep your account password private. You are responsible for
        activity on your account.
      </p>
      <H2>Products and prices</H2>
      <p>
        Prices are in Indian rupees and include GST. We try to keep product data accurate. If a price or
        description is clearly wrong, we may cancel the order and refund you in full.
      </p>
      <H2>Orders</H2>
      <p>
        An order is a request to buy. It is accepted when we confirm it. We may refuse or cancel an order for
        stock, pricing or fraud reasons.
      </p>
      <H2>Payment</H2>
      <p>
        Online payments are processed by Razorpay. Cash on delivery is available up to ₹20,000. The amount
        charged is the one recalculated on our server at the time of order placement.
      </p>
      <H2>Liability</H2>
      <p>
        Our liability for any order is limited to the amount you paid for it. Nothing here removes rights you
        have under Indian consumer law.
      </p>
      <H2>Governing law</H2>
      <p>These terms are governed by the laws of India. Courts in Bengaluru have jurisdiction.</p>
    </Page>
  );
}

export function ShippingPolicy() {
  return (
    <Page title="Shipping policy" intro="Where we deliver, how long it takes and what it costs.">
      <H2>Delivery times</H2>
      <p>
        Standard shipping takes 4 to 6 business days. Express shipping takes 1 to 2 business days where
        serviceable. Business days exclude Sundays and public holidays.
      </p>
      <H2>Costs</H2>
      <p>
        Standard shipping costs ₹79 and is free on orders above ₹999. Express shipping costs ₹149. Exact
        costs appear in the cart and at checkout before payment.
      </p>
      <H2>Serviceable PIN codes</H2>
      <p>
        We deliver to selected PIN codes across India. Use the "Check delivery" box on a product page to test
        a PIN code before you order.
      </p>
      <H2>Tracking</H2>
      <p>
        Tracking becomes available when the order ships. You can follow the status in your account under
        Orders.
      </p>
      <H2>Undeliverable orders</H2>
      <p>
        If two delivery attempts fail, the parcel returns to us. We refund the amount within 5 business days,
        minus shipping costs.
      </p>
    </Page>
  );
}

export function ReturnPolicy() {
  return (
    <Page title="Return and refund policy" intro="Seven days to change your mind, with a pickup from your door.">
      <H2>Eligible items</H2>
      <p>
        Returns are open for 7 days after delivery. Items must be unused, unwashed and in the original
        packaging with tags attached. Innerwear, cosmetics that have been opened and personalised items cannot
        be returned.
      </p>
      <H2>How to request</H2>
      <p>
        Open your order in your account and choose "Request a return". Pick a reason and a pickup date. Keep
        the item packed and ready.
      </p>
      <H2>Refunds</H2>
      <p>
        After we receive the item and check it, we refund within 5 business days. Online payments go back to
        the original method. Cash on delivery orders are refunded to a bank account you provide.
      </p>
      <H2>Exchanges</H2>
      <p>
        For a different size or colour, return the item and place a new order. This keeps stock accurate and is
        usually faster than an exchange.
      </p>
      <H2>Damaged or wrong items</H2>
      <p>
        Tell us within 48 hours of delivery with photos. We arrange a free pickup and send a replacement or a
        full refund, including shipping.
      </p>
    </Page>
  );
}
