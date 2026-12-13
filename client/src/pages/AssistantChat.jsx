import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Sparkles, Send, Bot, User, Package, ArrowRight, RotateCcw } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';
import { inr } from '../lib/format';
import { RatingStars, Spinner } from '../components/ui';

const SUGGESTIONS = [
  'Find me the best headphones under ₹2,000',
  'Show me products for a home office',
  'What is your return policy?',
  'Recommend a gift under ₹1,500',
  'Where is my order?',
];

function ProductRow({ product }) {
  const off = product.discountPercent || (product.mrp > product.price ? Math.round(((product.mrp - product.price) / product.mrp) * 100) : 0);
  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex items-center gap-3 rounded-xl border border-line bg-white p-2.5 transition hover:border-brand/40 hover:shadow-card"
    >
      <img
        src={product.images?.[0]}
        alt={product.name}
        className="h-16 w-16 shrink-0 rounded-lg border border-line object-cover"
        loading="lazy"
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold text-ink group-hover:text-brand">{product.name}</p>
        <p className="mt-0.5 text-[11px] text-muted">{product.brand}{product.category ? ` · ${product.category}` : ''}</p>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-[13px] font-bold">{inr(product.price)}</span>
          {off > 0 && <span className="text-[10.5px] font-semibold text-success">-{off}%</span>}
        </div>
        {product.rating > 0 && <RatingStars rating={product.rating} count={product.reviewCount || 0} className="mt-0.5" />}
      </div>
      <ArrowRight size={15} className="shrink-0 text-muted transition group-hover:text-brand" />
    </Link>
  );
}

function Bubble({ message }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
      <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${isUser ? 'bg-canvas text-ink' : 'bg-brand text-white'}`}>
        {isUser ? <User size={15} /> : <Sparkles size={15} />}
      </span>
      <div className={`min-w-0 max-w-[85%] ${isUser ? 'items-end' : ''}`}>
        <div className={`rounded-2xl px-3.5 py-2.5 text-sm leading-6 ${isUser ? 'rounded-tr-sm bg-ink text-white' : 'rounded-tl-sm border border-line bg-white text-ink'}`}>
          {message.text}
        </div>

        {message.order && (
          <Link to={message.order.link || '/account/orders'} className="mt-2 flex items-center gap-3 rounded-xl border border-line bg-white p-3 hover:border-brand/40">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand/10 text-brand"><Package size={16} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-semibold">{message.order.orderNumber}</span>
              <span className="block text-[11.5px] text-muted">{String(message.order.status || '').replace(/_/g, ' ')} · {inr(message.order.total)}</span>
            </span>
            <ArrowRight size={15} className="text-muted" />
          </Link>
        )}

        {message.products?.length > 0 && (
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {message.products.map((p) => (
              <ProductRow key={p.slug || p.id} product={p} />
            ))}
          </div>
        )}

        {message.comparison?.length > 1 && (
          <div className="mt-2 overflow-hidden rounded-xl border border-line bg-white">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-canvas text-[10.5px] uppercase tracking-wide text-muted">
                <tr><th className="px-3 py-2">Product</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Rating</th><th className="px-3 py-2">Stock</th></tr>
              </thead>
              <tbody>
                {message.comparison.map((c) => (
                  <tr key={c.slug} className="border-t border-line">
                    <td className="px-3 py-2 font-medium">{c.name}</td>
                    <td className="px-3 py-2">{inr(c.price)}</td>
                    <td className="px-3 py-2">{c.rating}</td>
                    <td className="px-3 py-2">{c.stock > 0 ? `${c.stock} left` : 'Out'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantChat() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [params] = useSearchParams();
  const toast = useToast();
  const scroller = useRef(null);
  const asked = useRef(false);

  const send = async (text) => {
    const message = String(text || '').trim();
    if (!message) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: message }]);
    setLoading(true);
    try {
      const res = await api.post('/assistant/chat', { message });
      const d = res.data.reply || {};
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: d.text || 'I did not catch that. Try another question.', products: d.products || [], order: d.order || null, comparison: d.comparison || [] },
      ]);
    } catch (err) {
      const e = apiError(err);
      setMessages((m) => [...m, { role: 'assistant', text: e.message }]);
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/assistant/status').then((r) => setStatus(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const q = params.get('q');
    if (q && !asked.current) {
      asked.current = true;
      send(q);
    }
  }, [params]);

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [messages, loading]);

  const clear = () => setMessages([]);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand">
            <Sparkles size={12} /> Nova · shopping assistant
          </p>
          <h1 className="mt-2 text-[26px] font-extrabold tracking-tight md:text-[32px]">Ask Nova anything</h1>
          <p className="mt-1 text-[13px] text-muted">Find products, check a budget, compare items or track an order. Answers use real catalogue data.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium ${status?.aiEnabled ? 'border-success/30 bg-success/10 text-success' : 'border-line bg-canvas text-muted'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${status?.aiEnabled ? 'bg-success' : 'bg-muted'}`} />
            {status?.aiEnabled ? `AI on · ${status.model}` : 'Rule engine'}
          </span>
          {messages.length > 0 && (
            <button onClick={clear} className="btn-secondary btn-sm"><RotateCcw size={13} /> New chat</button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div ref={scroller} className="h-[440px] space-y-4 overflow-y-auto p-4 sm:h-[520px]">
          {messages.length === 0 && (
            <div className="grid h-full place-items-center text-center">
              <div>
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-card"><Bot size={26} /></span>
                <p className="mt-3 font-display text-[15px] font-bold">Hello, I am Nova.</p>
                <p className="mt-1 text-[12.5px] text-muted">Ask for a product, a budget or an order update.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} onClick={() => send(s)} className="chip hover:border-brand hover:text-brand">{s}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <Bubble key={i} message={m} />
          ))}

          {loading && (
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand text-white"><Sparkles size={15} /></span>
              <div className="rounded-2xl rounded-tl-sm border border-line bg-white px-3.5 py-2.5">
                <Spinner size={16} />
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-center gap-2 border-t border-line bg-white p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a product, budget, order or policy…"
            aria-label="Message Nova"
            className="h-11 flex-1 rounded-full border border-line bg-canvas px-4 text-sm outline-none focus:border-brand focus:bg-white"
            disabled={loading}
          />
          <button type="submit" disabled={loading || !input.trim()} className="btn-primary h-11 px-5 disabled:opacity-40" aria-label="Send message">
            <Send size={16} /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
