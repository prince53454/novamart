import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard, Package, ShoppingCart, Users, Star, Tag, Image, Boxes, BarChart3, Settings,
  Plus, Pencil, Trash2, Search, ChevronRight, ArrowLeft, Save, Upload, Eye, EyeOff, ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';
import { inr, shortDate, dateTime, orderStatusLabel, statusTone } from '../lib/format';
import { Spinner, Modal, SmartImage } from '../components/ui';

const nav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/categories', label: 'Categories', icon: Boxes },
  { to: '/admin/brands', label: 'Brands', icon: Tag },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/coupons', label: 'Coupons', icon: Tag },
  { to: '/admin/banners', label: 'Banners', icon: Image },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="container-page py-24 text-center">
        <Spinner size={22} className="mx-auto text-brand" />
      </div>
    );
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.role !== 'admin')
    return (
      <div className="container-page py-20 text-center">
        <p className="font-display text-xl font-bold">Admin access only</p>
        <p className="mt-2 text-[13px] text-muted">This account does not have permission to open the panel.</p>
        <Link to="/" className="btn-primary mt-4">
          Back to the store
        </Link>
      </div>
    );
  return children;
}

export function AdminLayout() {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-canvas">
      <div className="border-b border-line bg-white">
        <div className="container-page flex h-14 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/" className="font-display text-[15px] font-extrabold tracking-wide">
              NOVAMART <span className="text-muted">Admin</span>
            </Link>
          </div>
          <div className="flex items-center gap-3 text-[12.5px]">
            <Link to="/" className="inline-flex items-center gap-1 text-muted hover:text-ink">
              View store <ExternalLink size={13} />
            </Link>
            <span className="hidden text-muted sm:inline">{user.email}</span>
          </div>
        </div>
      </div>

      <div className="container-page grid gap-6 py-6 lg:grid-cols-[230px_1fr]">
        <aside>
          <nav className="rounded-2xl border border-line bg-white p-2">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] transition ${
                    isActive ? 'bg-canvas font-semibold text-ink' : 'text-ink/75 hover:bg-canvas'
                  }`
                }
              >
                <n.icon size={15} className="text-muted" /> {n.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <main className="min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Card({ title, value, hint, icon: Icon, tone = 'ink' }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11.5px] font-medium text-muted">{title}</p>
        {Icon && <Icon size={15} className="text-muted" />}
      </div>
      <p className={`mt-2 font-display text-[22px] font-bold ${tone === 'success' ? 'text-success' : ''}`}>{value}</p>
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

function BarChart({ data, labelKey = '_id', valueKey = 'total' }) {
  if (!data?.length) return <p className="text-[12px] text-muted">No data yet.</p>;
  const max = Math.max(...data.map((d) => d[valueKey] || 0), 1);
  return (
    <div className="flex h-40 items-end gap-1.5">
      {data.map((d) => (
        <div key={d[labelKey]} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1">
          <span className="absolute -top-6 hidden rounded bg-ink px-1.5 py-0.5 text-[10px] text-white group-hover:block">
            {inr(d[valueKey])}
          </span>
          <div
            className="w-full rounded-t bg-brand/80 transition group-hover:bg-brand"
            style={{ height: `${Math.max(4, (d[valueKey] / max) * 100)}%` }}
          />
          <span className="text-[9px] text-muted">{String(d[labelKey]).slice(5)}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminDashboard() {
  const { data, loading } = useAdminFetch('/admin/stats');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[20px] font-bold">Dashboard</h1>
        <Link to="/admin/products/create" className="btn-primary btn-sm">
          <Plus size={14} /> New product
        </Link>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl skeleton" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card title="Revenue" value={inr(data?.revenue)} hint="Excludes cancelled orders" tone="success" />
            <Card title="Orders" value={data?.orders} hint={`${data?.statusBreakdown?.find((s) => s.status === 'pending')?.count || 0} pending`} />
            <Card title="Customers" value={data?.customers} hint={`${data?.newsletterCount || 0} newsletter subscribers`} />
            <Card title="Average order" value={inr(data?.averageOrderValue)} hint={`${data?.products} products live`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="mb-3 text-[13px] font-semibold">Revenue, last 30 days</p>
              <BarChart data={data?.revenueLast30} />
            </div>
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="mb-3 text-[13px] font-semibold">Top products by units sold</p>
              <ul className="space-y-2">
                {(data?.topProducts || []).map((p) => (
                  <li key={p._id} className="flex items-center gap-2.5">
                    <img src={p.images?.[0]} alt="" className="h-9 w-9 rounded object-cover" />
                    <span className="min-w-0 flex-1 truncate text-[12.5px]">{p.name}</span>
                    <span className="text-[11.5px] text-muted">{p.sold} sold</span>
                    <span className="text-[12px] font-semibold">{inr(p.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-white">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[13px] font-semibold">Recent orders</p>
              <Link to="/admin/orders" className="text-[11.5px] font-semibold text-brand">
                All orders
              </Link>
            </div>
            <ul className="divide-y divide-line">
              {(data?.recentOrders || []).map((o) => (
                <li key={o._id}>
                  <Link to={`/admin/orders/${o._id}`} className="flex items-center gap-3 px-4 py-2.5 text-[12.5px] hover:bg-canvas/60">
                    <span className="w-32 font-medium">{o.orderNumber}</span>
                    <span className="min-w-0 flex-1 truncate text-muted">{o.customer?.name || o.email}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${statusTone[o.status]}`}>
                      {orderStatusLabel[o.status]}
                    </span>
                    <span className="font-semibold">{inr(o.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {data?.lowStock > 0 && (
            <Link to="/admin/inventory" className="flex items-center justify-between rounded-xl border border-warn/30 bg-warn/5 px-4 py-3 text-[12.5px]">
              <span>
                <strong>{data.lowStock}</strong> products have 5 or fewer units left
              </span>
              <ChevronRight size={15} />
            </Link>
          )}
        </>
      )}
    </div>
  );
}

function useAdminFetch(url, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = () => {
    setLoading(true);
    api
      .get(url)
      .then((res) => setData(res.data))
      .catch((err) => setError(apiError(err).message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return { data, loading, error, reload: load };
}

const emptyProduct = {
  name: '',
  brand: '',
  category: '',
  subcategory: '',
  price: '',
  mrp: '',
  stock: '',
  description: '',
  highlights: '',
  images: '',
  sizes: '',
  colors: '',
  tags: '',
  badge: '',
  isActive: true,
  isFeatured: false,
  isNewArrival: false,
  isBestSeller: false,
};

export function AdminProducts() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, loading, reload } = useAdminFetch(`/admin/products?q=${encodeURIComponent(q)}&page=${page}&limit=20`, [q, page]);
  const toast = useToast();

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/admin/products/${p._id}`);
      toast.success('Product deleted');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[20px] font-bold">Products</h1>
        <Link to="/admin/products/create" className="btn-primary btn-sm">
          <Plus size={14} /> New product
        </Link>
      </div>

      <div className="mb-3 relative max-w-sm">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder="Search by name, brand or category"
          className="h-10 w-full rounded-lg border border-line pl-9 pr-3 text-[12.5px] focus:border-brand focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12.5px]">
            <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Product</th>
                <th className="px-3 py-2.5 font-medium">Category</th>
                <th className="px-3 py-2.5 font-medium">Price</th>
                <th className="px-3 py-2.5 font-medium">Stock</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-muted">
                    Loading…
                  </td>
                </tr>
              )}
              {!loading && (data?.items || []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-10 text-center text-muted">
                    No products found.
                  </td>
                </tr>
              )}
              {(data?.items || []).map((p) => (
                <tr key={p._id} className="hover:bg-canvas/40">
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <img src={p.images?.[0]} alt="" className="h-9 w-9 rounded object-cover" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{p.name}</p>
                        <p className="text-[11px] text-muted">{p.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{p.category}</td>
                  <td className="px-3 py-2.5">{inr(p.price)}</td>
                  <td className={`px-3 py-2.5 ${p.stock <= 5 ? 'font-semibold text-danger' : ''}`}>{p.stock}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${p.isActive ? 'bg-success/10 text-success' : 'bg-canvas text-muted'}`}>
                      {p.isActive ? 'Live' : 'Hidden'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex gap-1">
                      <Link to={`/product/${p.slug}`} className="rounded p-1.5 text-muted hover:text-ink" aria-label="View product">
                        <Eye size={14} />
                      </Link>
                      <Link to={`/admin/products/${p._id}/edit`} className="rounded p-1.5 text-muted hover:text-ink" aria-label="Edit product">
                        <Pencil size={14} />
                      </Link>
                      <button onClick={() => remove(p)} className="rounded p-1.5 text-muted hover:text-danger" aria-label="Delete product">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {data?.pages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5">
          {Array.from({ length: data.pages }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i + 1)}
              className={`h-8 min-w-8 rounded-lg border text-[12px] ${page === i + 1 ? 'border-ink bg-ink text-white' : 'border-line bg-white'}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState(emptyProduct);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { data: catData } = useAdminFetch('/admin/categories');
  const { data: brandData } = useAdminFetch('/admin/brands');

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/admin/products/${id}`)
      .then((res) => {
        const p = res.data.product;
        setForm({
          name: p.name,
          brand: p.brand,
          category: p.category,
          subcategory: p.subcategory || '',
          price: p.price,
          mrp: p.mrp,
          stock: p.stock,
          description: p.description,
          highlights: (p.highlights || []).join(', '),
          images: (p.images || []).join(', '),
          sizes: (p.sizes || []).join(', '),
          colors: (p.colors || []).map((c) => `${c.name}:${c.hex}`).join(', '),
          tags: (p.tags || []).join(', '),
          badge: p.badge || '',
          isActive: p.isActive,
          isFeatured: p.isFeatured,
          isNewArrival: p.isNewArrival,
          isBestSeller: p.isBestSeller,
        });
      })
      .catch((err) => toast.error(apiError(err).message));
  }, [id, isEdit, toast]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const upload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append('images', f));
      const res = await api.post('/admin/uploads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      const urls = res.data.urls.join(', ');
      setForm((f) => ({ ...f, images: f.images ? `${f.images}, ${urls}` : urls }));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(apiError(err).message);
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    const payload = {
      ...form,
      price: Number(form.price),
      mrp: Number(form.mrp),
      stock: Number(form.stock),
      colors: form.colors
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => {
          const [name, hex] = s.split(':');
          return { name: name?.trim(), hex: (hex || '#cccccc').trim() };
        }),
    };
    try {
      if (isEdit) await api.patch(`/admin/products/${id}`, payload);
      else await api.post('/admin/products', payload);
      toast.success(isEdit ? 'Product updated' : 'Product created');
      navigate('/admin/products');
    } catch (err) {
      const e2 = apiError(err);
      setErrors(e2.fields || {});
      toast.error(e2.message);
    } finally {
      setSaving(false);
    }
  };

  const input = (key, label, props = {}) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className={`input ${errors[key] ? 'input-error' : ''}`} value={form[key]} onChange={set(key)} {...props} />
      {errors[key] && <span className="field-error">{errors[key]}</span>}
    </label>
  );

  return (
    <form onSubmit={submit}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link to="/admin/products" className="rounded-lg border border-line p-2 hover:bg-canvas" aria-label="Back">
            <ArrowLeft size={15} />
          </Link>
          <h1 className="font-display text-[20px] font-bold">{isEdit ? 'Edit product' : 'New product'}</h1>
        </div>
        <button className="btn-primary btn-sm" disabled={saving}>
          {saving ? <Spinner /> : <><Save size={14} /> Save</>}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4 rounded-xl border border-line bg-white p-4">
          {input('name', 'Product name')}
          <div className="grid gap-3 sm:grid-cols-2">
            {input('brand', 'Brand')}
            <label className="block">
              <span className="label">Category</span>
              <select className="input" value={form.category} onChange={set('category')}>
                <option value="">Choose a category</option>
                {(catData?.categories || []).map((c) => (
                  <option key={c._id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.category && <span className="field-error">{errors.category}</span>}
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {input('price', 'Price (₹)', { type: 'number' })}
            {input('mrp', 'MRP (₹)', { type: 'number' })}
            {input('stock', 'Stock', { type: 'number' })}
          </div>
          <label className="block">
            <span className="label">Description</span>
            <textarea rows={4} className="w-full rounded-xl border border-line p-3 text-[13px] focus:border-brand focus:outline-none" value={form.description} onChange={set('description')} />
          </label>
          {input('highlights', 'Highlights (comma separated)')}
          {input('images', 'Image URLs (comma separated)')}
          <div className="flex items-center gap-2">
            <label className="btn-secondary btn-sm cursor-pointer">
              {uploading ? <Spinner /> : <><Upload size={14} /> Upload images</>}
              <input type="file" accept="image/*" multiple className="hidden" onChange={upload} />
            </label>
            <span className="text-[11px] text-muted">JPG, PNG or WEBP up to 5 MB each.</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {input('sizes', 'Sizes (comma separated)')}
            {input('colors', 'Colours (Name:#hex, …)')}
            {input('tags', 'Tags (comma separated)')}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="mb-2 text-[12.5px] font-semibold">Visibility</p>
            {[
              ['isActive', 'Live in the store'],
              ['isFeatured', 'Featured'],
              ['isNewArrival', 'New arrival'],
              ['isBestSeller', 'Best seller'],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center justify-between py-1.5 text-[12.5px]">
                {label}
                <input type="checkbox" checked={form[k]} onChange={set(k)} className="h-4 w-4 rounded border-line text-brand" />
              </label>
            ))}
            <label className="mt-2 block">
              <span className="label">Badge</span>
              <select className="input" value={form.badge} onChange={set('badge')}>
                {['', 'New', 'Bestseller', 'Limited'].map((b) => (
                  <option key={b || 'none'} value={b}>
                    {b || 'None'}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.images && (
            <div className="rounded-xl border border-line bg-white p-4">
              <p className="mb-2 text-[12.5px] font-semibold">Preview</p>
              <div className="grid grid-cols-2 gap-2">
                {form.images.split(',').slice(0, 4).map((src, i) => (
                  <SmartImage key={src.trim() + i} src={src.trim()} alt="" ratio="1 / 1" className="rounded-lg" />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

export function AdminOrders() {
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const { data, loading } = useAdminFetch(`/admin/orders?status=${status}&q=${encodeURIComponent(q)}`, [status, q]);

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Orders</h1>
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Order number or email"
            className="h-9 w-full rounded-lg border border-line pl-9 pr-3 text-[12.5px] focus:border-brand focus:outline-none"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 rounded-lg border border-line bg-white px-2 text-[12.5px]">
          <option value="all">All statuses</option>
          {Object.entries(orderStatusLabel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12.5px]">
            <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Order</th>
                <th className="px-3 py-2.5 font-medium">Customer</th>
                <th className="px-3 py-2.5 font-medium">Date</th>
                <th className="px-3 py-2.5 font-medium">Total</th>
                <th className="px-3 py-2.5 font-medium">Payment</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-muted">
                    Loading…
                  </td>
                </tr>
              )}
              {(data?.items || []).map((o) => (
                <tr key={o._id} className="hover:bg-canvas/40">
                  <td className="px-3 py-2.5">
                    <Link to={`/admin/orders/${o._id}`} className="font-medium text-brand hover:underline">
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5">{o.customer?.name || o.email}</td>
                  <td className="px-3 py-2.5 text-muted">{shortDate(o.createdAt)}</td>
                  <td className="px-3 py-2.5 font-medium">{inr(o.total)}</td>
                  <td className="px-3 py-2.5 text-muted">
                    {o.paymentMethod === 'cod' ? 'COD' : 'Online'} · {o.paymentStatus}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${statusTone[o.status]}`}>
                      {orderStatusLabel[o.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminOrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const { data, loading, reload } = useAdminFetch(`/admin/orders/${id}`, [id]);
  const [status, setStatus] = useState('');
  const [tracking, setTracking] = useState('');
  const order = data?.order;

  useEffect(() => {
    if (order) {
      setStatus(order.status);
      setTracking(order.trackingId || '');
    }
  }, [order?._id]);

  if (loading) return <div className="h-40 rounded-xl skeleton" />;
  if (!order) return <p className="text-[13px] text-muted">Order not found.</p>;

  const update = async () => {
    try {
      await api.patch(`/admin/orders/${id}`, { status, trackingId: tracking });
      toast.success('Order updated');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <Link to="/admin/orders" className="text-[12px] text-muted hover:text-ink">
        ← All orders
      </Link>
      <div className="mt-2 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold">{order.orderNumber}</h1>
          <p className="text-[12px] text-muted">{dateTime(order.createdAt)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${statusTone[order.status]}`}>
          {orderStatusLabel[order.status]}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-white">
            <ul className="divide-y divide-line">
              {order.items.map((i) => (
                <li key={i._id} className="flex items-center gap-3 p-3">
                  <img src={i.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium">{i.name}</p>
                    <p className="text-[11px] text-muted">
                      {[i.variant?.color, i.variant?.size].filter(Boolean).join(' · ')} · Qty {i.quantity} · {inr(i.unitPrice)} each
                    </p>
                  </div>
                  <p className="text-[12.5px] font-semibold">{inr(i.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <div className="border-t border-line p-3 text-[12px]">
              <div className="ml-auto max-w-xs space-y-1">
                <div className="flex justify-between"><span className="text-muted">Items</span><span>{inr(order.itemsTotal)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Discount</span><span>− {inr(order.discount)}</span></div>
                <div className="flex justify-between"><span className="text-muted">Shipping</span><span>{order.shipping === 0 ? 'Free' : inr(order.shipping)}</span></div>
                <div className="flex justify-between border-t border-line pt-1 font-bold"><span>Total</span><span>{inr(order.total)}</span></div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-white p-4">
            <p className="mb-2 text-[12.5px] font-semibold">Status history</p>
            <ul className="space-y-2 text-[12px]">
              {order.statusHistory.map((h, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/40" />
                  <span>
                    <strong>{orderStatusLabel[h.status] || h.status}</strong>
                    {h.note && <span className="text-muted"> — {h.note}</span>}
                    <span className="block text-[11px] text-muted">{dateTime(h.at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-white p-4">
            <p className="mb-2 text-[12.5px] font-semibold">Update order</p>
            <label className="block">
              <span className="label">Status</span>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
                {Object.entries(orderStatusLabel).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-2 block">
              <span className="label">Tracking ID</span>
              <input className="input" value={tracking} onChange={(e) => setTracking(e.target.value)} />
            </label>
            <button onClick={update} className="btn-primary btn-sm mt-3 w-full">
              Save changes
            </button>
          </div>

          <div className="rounded-xl border border-line bg-white p-4 text-[12px]">
            <p className="mb-1.5 font-semibold">Customer</p>
            <p>{order.customer?.name || order.address.fullName}</p>
            <p className="text-muted">{order.email}</p>
            <p className="mt-2 mb-1.5 font-semibold">Shipping address</p>
            <p className="leading-5 text-muted">
              {order.address.house}, {order.address.street}
              <br />
              {order.address.city}, {order.address.state} — {order.address.pinCode}
              <br />
              {order.address.phone}
            </p>
            <p className="mt-2 mb-1 font-semibold">Payment</p>
            <p className="text-muted">
              {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online'} · {order.paymentStatus}
              {order.paymentReference && <span className="block break-all text-[10.5px]">{order.paymentReference}</span>}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminCustomers() {
  const [q, setQ] = useState('');
  const { data, loading } = useAdminFetch(`/admin/customers?q=${encodeURIComponent(q)}`, [q]);

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Customers</h1>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search name, email or phone"
        className="mb-3 h-9 w-full max-w-xs rounded-lg border border-line px-3 text-[12.5px] focus:border-brand focus:outline-none"
      />
      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <table className="w-full text-left text-[12.5px]">
          <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">Name</th>
              <th className="px-3 py-2.5 font-medium">Email</th>
              <th className="px-3 py-2.5 font-medium">Phone</th>
              <th className="px-3 py-2.5 font-medium">Orders</th>
              <th className="px-3 py-2.5 font-medium">Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-muted">
                  Loading…
                </td>
              </tr>
            )}
            {(data?.customers || []).map((c) => (
              <tr key={c.id}>
                <td className="px-3 py-2.5 font-medium">{c.name}</td>
                <td className="px-3 py-2.5 text-muted">{c.email}</td>
                <td className="px-3 py-2.5 text-muted">{c.phone || '—'}</td>
                <td className="px-3 py-2.5">{c.orders}</td>
                <td className="px-3 py-2.5 font-medium">{inr(c.totalSpent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminReviews() {
  const { data, loading, reload } = useAdminFetch('/admin/reviews');
  const toast = useToast();

  const toggle = async (r) => {
    try {
      await api.patch(`/admin/reviews/${r._id}`, { status: r.status === 'published' ? 'hidden' : 'published' });
      toast.success('Review updated');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  const remove = async (r) => {
    if (!window.confirm('Delete this review?')) return;
    try {
      await api.delete(`/admin/reviews/${r._id}`);
      toast.success('Review deleted');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Reviews</h1>
      {loading ? (
        <div className="h-32 rounded-xl skeleton" />
      ) : (
        <ul className="space-y-2">
          {(data?.reviews || []).map((r) => (
            <li key={r._id} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[12.5px] font-semibold">
                    {r.title || 'No title'} <span className="font-normal text-muted">· {r.rating}★</span>
                  </p>
                  <p className="text-[11px] text-muted">
                    {r.name} on {r.product?.name} · {shortDate(r.createdAt)}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => toggle(r)} className="btn-secondary btn-sm">
                    {r.status === 'published' ? <><EyeOff size={13} /> Hide</> : <><Eye size={13} /> Publish</>}
                  </button>
                  <button onClick={() => remove(r)} className="rounded-lg border border-line p-2 text-muted hover:text-danger">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[12.5px] leading-6 text-ink/80">{r.body}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AdminCoupons() {
  const { data, loading, reload } = useAdminFetch('/admin/coupons');
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: '', type: 'percent', value: '', minSubtotal: '', maxDiscount: '', usageLimit: '', description: '' });

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', form);
      toast.success('Coupon created');
      setOpen(false);
      setForm({ code: '', type: 'percent', value: '', minSubtotal: '', maxDiscount: '', usageLimit: '', description: '' });
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await api.delete(`/admin/coupons/${id}`);
      toast.success('Coupon deleted');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h1 className="font-display text-[20px] font-bold">Coupons</h1>
        <button onClick={() => setOpen(true)} className="btn-primary btn-sm">
          <Plus size={14} /> New coupon
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-white">
        <table className="w-full text-left text-[12.5px]">
          <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
            <tr>
              <th className="px-3 py-2.5 font-medium">Code</th>
              <th className="px-3 py-2.5 font-medium">Discount</th>
              <th className="px-3 py-2.5 font-medium">Min order</th>
              <th className="px-3 py-2.5 font-medium">Used</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {loading && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted">
                  Loading…
                </td>
              </tr>
            )}
            {(data?.coupons || []).map((c) => (
              <tr key={c._id}>
                <td className="px-3 py-2.5 font-semibold">{c.code}</td>
                <td className="px-3 py-2.5">{c.type === 'percent' ? `${c.value}%` : inr(c.value)}</td>
                <td className="px-3 py-2.5 text-muted">{inr(c.minSubtotal)}</td>
                <td className="px-3 py-2.5 text-muted">
                  {c.usedCount}/{c.usageLimit || '∞'}
                </td>
                <td className="px-3 py-2.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] ${c.isActive ? 'bg-success/10 text-success' : 'bg-canvas text-muted'}`}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <button onClick={() => remove(c._id)} className="rounded p-1.5 text-muted hover:text-danger">
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="New coupon">
        <form onSubmit={save} className="space-y-3">
          <label className="block">
            <span className="label">Code</span>
            <input className="input uppercase" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} required />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Type</span>
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="percent">Percent</option>
                <option value="flat">Flat ₹</option>
              </select>
            </label>
            <label className="block">
              <span className="label">Value</span>
              <input type="number" className="input" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} required />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="label">Min order ₹</span>
              <input type="number" className="input" value={form.minSubtotal} onChange={(e) => setForm({ ...form, minSubtotal: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Max discount ₹</span>
              <input type="number" className="input" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className="label">Description</span>
            <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <button className="btn-primary w-full">Create coupon</button>
        </form>
      </Modal>
    </div>
  );
}

export function AdminCategories() {
  const { data, loading, reload } = useAdminFetch('/admin/categories');
  const toast = useToast();
  const [form, setForm] = useState({ name: '', description: '' });

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', form);
      toast.success('Category created');
      setForm({ name: '', description: '' });
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Categories</h1>
      <form onSubmit={add} className="mb-4 grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-[1fr_1.5fr_auto]">
        <input className="input h-10" placeholder="Category name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="input h-10" placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <button className="btn-primary btn-sm">Add</button>
      </form>
      {loading ? (
        <div className="h-32 rounded-xl skeleton" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Name</th>
                <th className="px-3 py-2.5 font-medium">Slug</th>
                <th className="px-3 py-2.5 font-medium">Subcategories</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(data?.categories || []).map((c) => (
                <tr key={c._id}>
                  <td className="px-3 py-2.5 font-medium">{c.name}</td>
                  <td className="px-3 py-2.5 text-muted">{c.slug}</td>
                  <td className="px-3 py-2.5 text-muted">{(c.subcategories || []).join(', ') || '—'}</td>
                  <td className="px-3 py-2.5">{c.isActive ? 'Active' : 'Hidden'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminBrands() {
  const { data, loading, reload } = useAdminFetch('/admin/brands');
  const toast = useToast();
  const [form, setForm] = useState({ name: '', tagline: '' });

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/brands', form);
      toast.success('Brand created');
      setForm({ name: '', tagline: '' });
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Brands</h1>
      <form onSubmit={add} className="mb-4 grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-[1fr_1.5fr_auto]">
        <input className="input h-10" placeholder="Brand name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="input h-10" placeholder="Tagline" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
        <button className="btn-primary btn-sm">Add</button>
      </form>
      {loading ? (
        <div className="h-32 rounded-xl skeleton" />
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.brands || []).map((b) => (
            <div key={b._id} className="rounded-xl border border-line bg-white p-3">
              <p className="text-[13px] font-semibold">{b.name}</p>
              <p className="text-[11.5px] text-muted">{b.tagline}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminBanners() {
  const { data, loading, reload } = useAdminFetch('/admin/banners');
  const toast = useToast();
  const [form, setForm] = useState({ title: '', subtitle: '', image: '', href: '/shop', placement: 'hero' });

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/banners', form);
      toast.success('Banner created');
      setForm({ title: '', subtitle: '', image: '', href: '/shop', placement: 'hero' });
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this banner?')) return;
    try {
      await api.delete(`/admin/banners/${id}`);
      toast.success('Banner deleted');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Banners</h1>
      <form onSubmit={add} className="mb-4 grid gap-2 rounded-xl border border-line bg-white p-3 sm:grid-cols-2">
        <input className="input h-10" placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input className="input h-10" placeholder="Subtitle" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
        <input className="input h-10" placeholder="Image URL" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} required />
        <input className="input h-10" placeholder="Link" value={form.href} onChange={(e) => setForm({ ...form, href: e.target.value })} />
        <select className="input h-10" value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })}>
          <option value="hero">Hero</option>
          <option value="promo">Promo</option>
          <option value="strip">Strip</option>
        </select>
        <button className="btn-primary btn-sm">Add banner</button>
      </form>

      {loading ? (
        <div className="h-32 rounded-xl skeleton" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {(data?.banners || []).map((b) => (
            <div key={b._id} className="overflow-hidden rounded-xl border border-line bg-white">
              <img src={b.image} alt="" className="h-32 w-full object-cover" />
              <div className="flex items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold">{b.title}</p>
                  <p className="text-[11px] text-muted">
                    {b.placement} · {b.href}
                  </p>
                </div>
                <button onClick={() => remove(b._id)} className="rounded p-1.5 text-muted hover:text-danger">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminInventory() {
  const { data, loading, reload } = useAdminFetch('/admin/inventory');
  const toast = useToast();
  const [draft, setDraft] = useState({});

  const save = async (p) => {
    const stock = draft[p._id];
    if (stock === undefined) return;
    try {
      await api.patch(`/admin/inventory/${p._id}`, { stock: Number(stock) });
      toast.success(`${p.name} stock updated`);
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <h1 className="mb-3 font-display text-[20px] font-bold">Inventory</h1>
      {loading ? (
        <div className="h-40 rounded-xl skeleton" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-white">
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-line bg-canvas/60 text-[11px] uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2.5 font-medium">Product</th>
                <th className="px-3 py-2.5 font-medium">Sold</th>
                <th className="px-3 py-2.5 font-medium">Stock</th>
                <th className="px-3 py-2.5 font-medium">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(data?.products || []).map((p) => (
                <tr key={p._id}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      <img src={p.images?.[0]} alt="" className="h-8 w-8 rounded object-cover" />
                      <span className="truncate">{p.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{p.sold}</td>
                  <td className={`px-3 py-2.5 font-semibold ${p.stock <= 5 ? 'text-danger' : ''}`}>{p.stock}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        placeholder={String(p.stock)}
                        value={draft[p._id] ?? ''}
                        onChange={(e) => setDraft({ ...draft, [p._id]: e.target.value })}
                        className="h-8 w-20 rounded-lg border border-line px-2 text-[12px]"
                      />
                      <button onClick={() => save(p)} className="btn-secondary btn-sm">
                        Set
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminAnalytics() {
  const { data, loading } = useAdminFetch('/admin/analytics');
  const stats = useAdminFetch('/admin/stats');

  if (loading || stats.loading) return <div className="h-40 rounded-xl skeleton" />;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-[20px] font-bold">Analytics</h1>

      <div className="rounded-xl border border-line bg-white p-4">
        <p className="mb-3 text-[13px] font-semibold">Revenue by month</p>
        <BarChart data={data?.months} valueKey="revenue" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-line bg-white p-4">
          <p className="mb-2 text-[13px] font-semibold">Revenue by city</p>
          <ul className="space-y-1.5 text-[12.5px]">
            {(data?.byCity || []).map((c) => (
              <li key={c._id || 'unknown'} className="flex justify-between">
                <span className="text-muted">{c._id || 'Not set'}</span>
                <span className="font-medium">{inr(c.revenue)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-white p-4">
          <p className="mb-2 text-[13px] font-semibold">Payment split</p>
          <ul className="space-y-1.5 text-[12.5px]">
            {(data?.byPayment || []).map((p) => (
              <li key={p._id} className="flex justify-between">
                <span className="text-muted">{p._id === 'cod' ? 'Cash on delivery' : 'Online'}</span>
                <span className="font-medium">{p.count} orders</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-white p-4">
        <p className="mb-2 text-[13px] font-semibold">Units sold by category</p>
        <ul className="space-y-1.5 text-[12.5px]">
          {(stats.data?.byCategory || []).map((c) => (
            <li key={c._id} className="flex justify-between">
              <span className="text-muted">{c._id}</span>
              <span className="font-medium">{c.sold} units</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function AdminSettings() {
  const { data, loading } = useAdminFetch('/admin/settings');
  if (loading) return <div className="h-40 rounded-xl skeleton" />;
  return (
    <div className="space-y-4">
      <h1 className="font-display text-[20px] font-bold">Settings</h1>
      <div className="rounded-xl border border-line bg-white p-4 text-[12.5px]">
        <p className="mb-2 font-semibold">Store</p>
        <dl className="space-y-1.5">
          {Object.entries(data?.store || {}).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4">
              <dt className="capitalize text-muted">{k.replace(/([A-Z])/g, ' $1')}</dt>
              <dd className="font-medium">{String(v)}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="rounded-xl border border-line bg-white p-4 text-[12.5px]">
        <p className="mb-2 font-semibold">Payments</p>
        <p className="text-muted">
          Razorpay keys: {data?.payments?.razorpay ? 'configured' : 'not configured (demo payments only)'}
        </p>
        <p className="text-muted">Cash on delivery: {data?.payments?.cod ? 'enabled' : 'disabled'}</p>
      </div>
      <div className="rounded-xl border border-line bg-white p-4 text-[12.5px]">
        <p className="mb-2 font-semibold">Shipping</p>
        <p className="text-muted">Standard is free above {inr(data?.shipping?.standardFreeAbove)}.</p>
        <p className="text-muted">Express costs {inr(data?.shipping?.expressCost)}.</p>
      </div>
      <div className="rounded-xl border border-line bg-white p-4 text-[12.5px]">
        <p className="mb-2 font-semibold">Environment</p>
        <p className="text-muted">{data?.environment}</p>
        <p className="mt-2 text-[11.5px] text-muted">
          Change secrets in <code className="rounded bg-canvas px-1 py-0.5">server/.env</code>.
        </p>
      </div>
    </div>
  );
}
