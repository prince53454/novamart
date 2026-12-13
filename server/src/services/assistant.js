import Product from '../models/Product.js';
import Order from '../models/Order.js';
import { env } from '../config/env.js';

/**
 * Shopping assistant.
 * The rule engine answers from the database only: it never invents products,
 * prices, stock or order facts. When an LLM key is configured, the model gets
 * the same database facts as context and may only phrase them.
 */

const POLICY = {
  returns:
    'Returns are open for 7 days after delivery. Open the order in your account and choose Return. Refunds go back to the payment method in 5 to 7 business days.',
  shipping:
    'Standard delivery takes 4 to 6 business days and costs ₹79, free above ₹999. Express takes 1 to 2 business days for ₹149.',
  cod: 'Cash on delivery is available up to ₹20,000. Orders above that need online payment.',
  payment:
    'We take Razorpay online payments and cash on delivery. Prepaid orders get a 3% discount.',
  cancellation:
    'You can cancel an order until it is packed. After that, contact support inside 24 hours.',
  warranty:
    'Warranty is set by the brand. The product page lists the warranty period for each item.',
  contact: 'You can reach support from the Contact page. We reply inside one business day.',
};

const escapeRx = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const INTENTS = [
  { name: 'order_status', rx: /\b(where is my order|order status|track( my)? order|my order|order #[a-z0-9-]+|nm-\d{4}-\w+)\b/i },
  { name: 'policy', rx: /\b(return|refund|policy|shipping|delivery time|warranty|cancel|cod|cash on delivery|payment)\b/i },
  { name: 'compare', rx: /\b(compare|difference between|vs\.?|versus)\b/i },
  { name: 'gift', rx: /\b(gift|present|birthday|anniversary)\b/i },
  { name: 'best_rated', rx: /\b(best|top) (rated|reviewed|rating)|highest rating\b/i },
  { name: 'category', rx: /\b(home office|work from home|kitchen|fitness|gaming setup|study|travel)\b/i },
  { name: 'cart', rx: /\b(cart|checkout|coupon|discount code|basket)\b/i },
  { name: 'budget', rx: /\b(under|below|less than|budget|around|upto|up to)\b.*(₹|rs\.?|inr|rupees)?\s*\d/i },
  { name: 'discover', rx: /\b(find|show|recommend|suggest|looking for|need|buy|search)\b/i },
];

export function detectIntent(text, { authenticated = false } = {}) {
  const clean = String(text || '').trim();
  if (!clean) return { name: 'empty' };
  const budget = parseBudget(clean);
  for (const intent of INTENTS) {
    if (!intent.rx.test(clean)) continue;
    if (intent.name === 'order_status' && !authenticated) return { name: 'order_status_auth' };
    return { name: intent.name, budget };
  }
  return { name: 'fallback', budget };
}

export function parseBudget(text) {
  const s = String(text).toLowerCase().replace(/,/g, '');
  const match = s.match(/(?:under|below|less than|budget of|around|upto|up to|max)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})/);
  if (!match) {
    const any = s.match(/(?:₹|rs\.?|inr)\s*(\d{2,6})/);
    if (!any) return null;
    return Number(any[1]);
  }
  const value = Number(match[1]);
  return value > 0 ? value : null;
}

const CARD = 'name slug brand category price mrp images rating reviewCount stock tags colors sizes badge';

function cardOf(p) {
  if (typeof p.toCard === 'function') return { ...p.toCard(), reason: p.reason || '' };
  return {
    id: p._id || p.id,
    name: p.name,
    slug: p.slug,
    brand: p.brand,
    category: p.category,
    subcategory: p.subcategory,
    price: p.price,
    mrp: p.mrp,
    discountPercent: p.discountPercent,
    images: (p.images || []).slice(0, 2),
    rating: p.rating,
    reviewCount: p.reviewCount,
    badge: p.badge,
    stock: p.stock,
    colors: p.colors || [],
    sizes: p.sizes || [],
    flashSaleEndsAt: p.flashSaleEndsAt || null,
    reason: p.reason || '',
  };
}

async function searchProducts({ text, budget, categoryHint, minRating, limit = 4 }) {
  const filter = { isActive: true };
  if (budget) filter.price = { $lte: budget };
  if (minRating) filter.rating = { $gte: minRating };
  if (categoryHint) {
    filter.$or = [
      { category: new RegExp(escapeRx(categoryHint), 'i') },
      { subcategory: new RegExp(escapeRx(categoryHint), 'i') },
      { tags: new RegExp(escapeRx(categoryHint), 'i') },
      { name: new RegExp(escapeRx(categoryHint), 'i') },
    ];
  } else if (text) {
    const words = String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(
        (w) =>
          w.length > 2 &&
          !/^\d+$/.test(w) &&
          ![
            'find', 'show', 'best', 'under', 'below', 'less', 'than', 'recommend', 'suggest',
            'looking', 'need', 'buy', 'with', 'for', 'the', 'and', 'gift', 'me', 'rupees',
            'price', 'budget', 'product', 'products', 'item', 'items', 'something', 'anything',
            'good', 'nice', 'cheap', 'top', 'rated', 'want', 'get', 'some', 'any',
          ].includes(w)
      );
    if (words.length) {
      filter.$or = words.flatMap((w) => [
        { name: new RegExp(escapeRx(w), 'i') },
        { brand: new RegExp(escapeRx(w), 'i') },
        { category: new RegExp(escapeRx(w), 'i') },
        { tags: new RegExp(escapeRx(w), 'i') },
      ]);
    }
  }
  const rows = await Product.find(filter).sort({ rating: -1, sold: -1 }).limit(limit).select(CARD).lean();
  return rows.map((r) => cardOf(r));
}

function ru(v) {
  return `₹${Number(v).toLocaleString('en-IN')}`;
}

async function compareProducts(names) {
  const words = String(names)
    .split(/\b(?:vs\.?|versus|and|or|with)\b|,/i)
    .map((w) => w.trim())
    .filter((w) => w.length > 2)
    .slice(0, 2);
  const found = [];
  for (const word of words) {
    const p = await Product.findOne({
      isActive: true,
      $or: [{ name: new RegExp(escapeRx(word), 'i') }, { brand: new RegExp(escapeRx(word), 'i') }],
    })
      .sort({ rating: -1 })
      .select(`${CARD} specs`);
    if (p) found.push(p);
  }
  return found;
}

async function latestOrderFor(userId, orderNumber) {
  const query = orderNumber
    ? { orderNumber: orderNumber.toUpperCase(), customer: userId }
    : { customer: userId };
  return Order.findOne(query).sort({ createdAt: -1 });
}

function orderReply(order) {
  if (!order) return { text: 'I could not find that order on your account. Check the order number or open Account > Orders.' };
  const eta = order.estimatedDelivery ? new Date(order.estimatedDelivery).toDateString() : 'soon';
  const paid = order.paymentStatus === 'paid' ? 'paid' : order.paymentMethod === 'cod' ? 'cash on delivery' : 'payment pending';
  return {
    text: `Order ${order.orderNumber} is ${order.status.replace(/_/g, ' ')} (${paid}). Estimated delivery: ${eta}.`,
    order: {
      id: order._id,
      orderNumber: order.orderNumber,
      status: order.status,
      total: order.total,
      link: `/account/orders/${order._id}`,
    },
  };
}

function policyReply(text) {
  const lower = text.toLowerCase();
  const key = ['return', 'refund'].some((k) => lower.includes(k))
    ? 'returns'
    : lower.includes('cancel')
      ? 'cancellation'
      : lower.includes('warranty')
        ? 'warranty'
        : lower.includes('cod') || lower.includes('cash')
          ? 'cod'
          : lower.includes('payment')
            ? 'payment'
            : 'shipping';
  return { text: POLICY[key], topic: key };
}

/**
 * Rule-based answer. Always returns { text, products?, intent, source }.
 */
export async function ruleAnswer({ message, user }) {
  const intent = detectIntent(message, { authenticated: Boolean(user) });
  const lower = message.toLowerCase();

  if (intent.name === 'empty') return { text: 'Ask me for a product, a budget, or an order update.', intent: 'empty', source: 'rules' };

  if (intent.name === 'order_status_auth')
    return { text: 'Please sign in first. Then I can check your order status for you.', intent: 'order_status', source: 'rules', needsAuth: true };

  if (intent.name === 'order_status') {
    const num = message.match(/nm-\d{4}-[a-z0-9]+/i)?.[0];
    const order = await latestOrderFor(user._id, num);
    return { ...orderReply(order), intent: 'order_status', source: 'database' };
  }

  if (intent.name === 'policy' && !/\b(product|products)\b/.test(lower)) {
    return { ...policyReply(message), intent: 'policy', source: 'policy' };
  }

  if (intent.name === 'compare') {
    const found = await compareProducts(message.replace(/compare/gi, '').replace(/\b(these|two|products?|show)\b/gi, ''));
    if (found.length < 2)
      return {
        text: 'Name two products, for example "compare Nova X1 vs Orbit Pro". I will line up price, rating and stock.',
        intent: 'compare',
        source: 'database',
      };
    return {
      text: `Here is the comparison for ${found.map((p) => p.name).join(' and ')}.`,
      products: found.map((p) => cardOf(p)),
      comparison: found.map((p) => ({
        name: p.name,
        slug: p.slug,
        price: p.price,
        rating: p.rating,
        stock: p.stock,
        brand: p.brand,
      })),
      intent: 'compare',
      source: 'database',
    };
  }

  if (intent.name === 'cart')
    return {
      text: 'Open the cart to change quantities, add a coupon or use reward points. Prepaid orders get a 3% discount. Coupon codes are checked on the server.',
      intent: 'cart',
      source: 'rules',
    };

  if (intent.name === 'gift' || intent.name === 'budget') {
    const budget = intent.budget || (intent.name === 'gift' ? 1500 : null);
    const products = await searchProducts({ text: message, budget, limit: 4 });
    if (!products.length)
      return {
        text: budget ? `I found no active products under ${ru(budget)}. Try a higher budget.` : 'Tell me a budget, for example "gift under ₹1,500".',
        intent: intent.name,
        source: 'database',
      };
    return {
      text: `Here ${products.length === 1 ? 'is 1 option' : `are ${products.length} options`}${budget ? ` under ${ru(budget)}` : ''}. Prices and stock come from the catalogue.`,
      products,
      intent: intent.name,
      source: 'database',
    };
  }

  if (intent.name === 'best_rated') {
    const products = await searchProducts({ text: '', minRating: 4, limit: 4 });
    return {
      text: 'These have the highest customer ratings right now.',
      products,
      intent: 'best_rated',
      source: 'database',
    };
  }

  const categoryHint = lower.match(/\b(home office|work from home|kitchen|fitness|gaming|study|travel)\b/)?.[0];
  const products = await searchProducts({ text: message, budget: intent.budget, categoryHint, limit: 4 });
  if (products.length) {
    return {
      text: `Here is what the catalogue has${intent.budget ? ` under ${ru(intent.budget)}` : ''}. I only show active products with real prices.`,
      products,
      intent: intent.name,
      source: 'database',
    };
  }

  const popular = await Product.find({ isActive: true }).sort({ sold: -1 }).limit(3).select(CARD).lean();
  return {
    text: 'I did not find a match. Try a category, a budget like "under ₹2,000", or ask about shipping and returns.',
    products: popular.map((p) => cardOf(p)),
    intent: 'fallback',
    source: 'database',
  };
}

/** Optional LLM layer. Only used when a key exists; always grounded in database rows. */
export async function llmAnswer({ message, user, history = [] }) {
  if (!env.GEMINI_API_KEY) return null;
  const base = await ruleAnswer({ message, user });
  const context = (base.products || []).map((p) => ({
    name: p.name,
    brand: p.brand,
    price: p.price,
    stock: p.stock,
    rating: p.rating,
  }));
  const model = env.AI_MODEL || 'gemini-2.0-flash';
  const contents = [
    {
      role: 'user',
      parts: [
        {
          text: `Customer question: ${message}\nDatabase facts: ${JSON.stringify(context)}\nRule answer: ${base.text}`,
        },
      ],
    },
    ...history
      .slice(-4)
      .map((h) => ({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: String(h.text || '').slice(0, 400) }] })),
  ];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'You are the NOVAMART shopping assistant. Use only the facts given. Never invent products, prices, stock, reviews or orders. Keep answers short and friendly.',
              },
            ],
          },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 1024,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
    if (!text) return null;
    return { ...base, text, source: 'ai+rules' };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const FAQ = [
  { q: 'Find me the best headphones under ₹2,000', hint: 'budget' },
  { q: 'Show me products for a home office', hint: 'category' },
  { q: 'What is your return policy?', hint: 'policy' },
  { q: 'Where is my order?', hint: 'order' },
  { q: 'Recommend a gift under ₹1,500', hint: 'gift' },
];
