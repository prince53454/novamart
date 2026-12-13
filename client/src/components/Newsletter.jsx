import { useState } from 'react';
import { ArrowRight, Mail, Check } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Spinner } from './ui';

export default function Newsletter({ variant = 'band' }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) {
      setError('Enter a valid email address');
      return;
    }
    setState('loading');
    try {
      const res = await api.post('/newsletter', { email, source: 'homepage' });
      setState('done');
      setDone(true);
      toast.success(res.data.message);
    } catch (err) {
      setState('error');
      const msg = apiError(err).message;
      setError(msg);
      toast.error(msg);
    }
  };

  const form = (
    <form onSubmit={submit} className="w-full">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Mail size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <label htmlFor={`newsletter-${variant}`} className="sr-only">
            Email address
          </label>
          <input
            id={`newsletter-${variant}`}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (done) setDone(false);
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `newsletter-error-${variant}` : undefined}
            className={`input pl-10 ${error ? 'input-error' : ''}`}
            disabled={state === 'loading'}
          />
        </div>
        <button type="submit" className="btn-primary shrink-0" disabled={state === 'loading' || done}>
          {state === 'loading' ? (
            <>
              <Spinner /> Subscribing
            </>
          ) : done ? (
            <>
              <Check size={16} /> Subscribed
            </>
          ) : (
            <>
              Subscribe <ArrowRight size={16} />
            </>
          )}
        </button>
      </div>
      {error && (
        <p id={`newsletter-error-${variant}`} className="field-error">
          {error}
        </p>
      )}
      <p className="mt-2 text-[12px] text-muted">
        We send one email a week. Unsubscribe in one click.
      </p>
    </form>
  );

  if (variant === 'inline') return form;

  return (
    <section className="container-page">
      <div className="overflow-hidden rounded-[24px] bg-gradient-to-br from-[#4A39D6] via-brand to-[#8B7CFF] px-6 py-10 text-white md:px-12 md:py-14">
        <div className="grid gap-8 md:grid-cols-2 md:items-center">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">Newsletter</p>
            <h2 className="text-[28px] font-bold leading-tight md:text-[36px]">Stay in the Loop</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/70">
              Exclusive offers, early access to new arrivals and product updates. No noise.
            </p>
          </div>
          <div className="[&_.input]:border-white/15 [&_.input]:bg-white/5 [&_.input]:text-white [&_.input]:placeholder:text-white/40 [&_p]:text-white/50">
            {form}
          </div>
        </div>
      </div>
    </section>
  );
}
