import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams, Navigate } from 'react-router-dom';
import {
  LayoutDashboard, User, MapPin, Package, Heart, Bell, ShieldCheck, LogOut, Plus, Pencil, Trash2,
  Check, X, Truck, ChevronRight, AlertCircle, Star, LocateFixed, Loader2, RotateCcw, FileText,
} from 'lucide-react';
import { locateAddress, pinLookup } from '../lib/geo';
import CitySelect from '../components/CitySelect';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';
import { inr, shortDate, dateTime, orderStatusLabel, statusTone, initials } from '../lib/format';
import { Spinner } from '../components/ui';
import Wishlist from './Wishlist';

const links = [
  { to: '/account', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package },
  { to: '/account/wishlist', label: 'Wishlist', icon: Heart },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin },
  { to: '/account/profile', label: 'Profile', icon: User },
  { to: '/account/notifications', label: 'Notifications', icon: Bell },
  { to: '/account/security', label: 'Security', icon: ShieldCheck },
];

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = window.location.pathname;
  if (loading)
    return (
      <div className="container-page py-24 text-center">
        <Spinner size={22} className="mx-auto text-brand" />
      </div>
    );
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location)}`} replace />;
  return children;
}

export function AccountLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="container-page py-6 md:py-10">
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside>
          <div className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-center gap-3 border-b border-line pb-4">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-ink text-[13px] font-bold text-white">
                {initials(user.name)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold">{user.name}</p>
                <p className="truncate text-[11.5px] text-muted">{user.email}</p>
              </div>
            </div>
            <nav className="mt-2 space-y-0.5">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] transition ${
                      isActive ? 'bg-canvas font-semibold text-ink' : 'text-ink/75 hover:bg-canvas'
                    }`
                  }
                >
                  <l.icon size={16} className="text-muted" /> {l.label}
                </NavLink>
              ))}
              <button
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] text-ink/75 transition hover:bg-canvas"
              >
                <LogOut size={16} className="text-muted" /> Sign out
              </button>
            </nav>
          </div>
        </aside>
        <div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const { data, loading } = useAccountFetch('/account/summary');

  const cards = [
    { label: 'Total orders', value: data?.totalOrders ?? '—', icon: Package, to: '/account/orders' },
    { label: 'Pending deliveries', value: data?.pendingDeliveries ?? '—', icon: Truck, to: '/account/orders?status=active' },
    { label: 'Wishlist items', value: data?.wishlistCount ?? '—', icon: Heart, to: '/account/wishlist' },
    {
      label: 'Profile complete',
      value: data ? `${Math.round((data.profileCompletion / 5) * 100)}%` : '—',
      icon: User,
      to: '/account/profile',
    },
  ];

  return (
    <div>
      <div className="mb-5">
        <h1 className="font-display text-[22px] font-bold">Hello, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 text-[12.5px] text-muted">Here is what is happening with your account.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="rounded-xl border border-line bg-white p-4 transition hover:border-ink/20">
            <c.icon size={17} className="text-muted" />
            <p className="mt-2.5 font-display text-[22px] font-bold">{loading ? '—' : c.value}</p>
            <p className="text-[11.5px] text-muted">{c.label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-line bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-[15px] font-bold">Recent orders</h2>
          <Link to="/account/orders" className="text-[12px] font-semibold text-brand hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="space-y-2 p-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-14 rounded-lg skeleton" />
            ))}
          </div>
        ) : (data?.recentOrders || []).length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-[13px] text-muted">No orders yet.</p>
            <Link to="/shop" className="btn-primary btn-sm mt-3">
              Start shopping
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.recentOrders.map((o) => (
              <li key={o._id}>
                <Link to={`/account/orders/${o._id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-canvas/60">
                  <img src={o.items[0]?.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-semibold">{o.orderNumber}</p>
                    <p className="text-[11.5px] text-muted">
                      {shortDate(o.createdAt)} · {o.items.length} item{o.items.length > 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${statusTone[o.status]}`}>
                    {orderStatusLabel[o.status]}
                  </span>
                  <p className="text-[12.5px] font-semibold">{inr(o.total)}</p>
                  <ChevronRight size={15} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function useAccountFetch(url, deps = []) {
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

export function Profile() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', avatar: user.avatar || '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      await api.patch('/account/profile', form);
      await refreshUser();
      toast.success('Profile updated');
      setEditing(false);
    } catch (err) {
      const e2 = apiError(err);
      setErrors(e2.fields);
      toast.error(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-[20px] font-bold">Profile</h1>
          <p className="mt-1 text-[12.5px] text-muted">Your name and phone number appear on orders.</p>
        </div>
        {!editing && (
          <button onClick={() => setEditing(true)} className="btn-secondary btn-sm">
            <Pencil size={13} /> Edit
          </button>
        )}
      </div>

      <div className="mt-5 flex items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-canvas font-display text-[20px] font-bold">
          {initials(user.name)}
        </span>
        <div>
          <p className="text-[13.5px] font-semibold">{user.name}</p>
          <p className="text-[12px] text-muted">{user.email}</p>
          {user.emailVerified ? (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-success">
              <Check size={12} /> Email verified
            </p>
          ) : (
            <button
              onClick={async () => {
                try {
                  const res = await api.post('/auth/resend-verification');
                  toast.success(res.data.devLink ? 'Verification link created. Check the server log.' : res.data.message);
                } catch (err) {
                  toast.error(apiError(err).message);
                }
              }}
              className="mt-1 text-[11px] font-medium text-brand hover:underline"
            >
              Verify your email
            </button>
          )}
        </div>
      </div>

      <form onSubmit={save} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Full name</span>
          <input
            className={`input ${errors.name ? 'input-error' : ''}`}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            disabled={!editing}
          />
          {errors.name && <span className="field-error">{errors.name}</span>}
        </label>
        <label className="block">
          <span className="label">Email address</span>
          <input className="input bg-canvas" value={user.email} disabled />
          <span className="mt-1 block text-[11px] text-muted">Contact support to change your email.</span>
        </label>
        <label className="block">
          <span className="label">Mobile number</span>
          <input
            className={`input ${errors.phone ? 'input-error' : ''}`}
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            disabled={!editing}
            inputMode="tel"
          />
          {errors.phone && <span className="field-error">{errors.phone}</span>}
        </label>
        <label className="block">
          <span className="label">Profile picture URL</span>
          <input
            className="input"
            value={form.avatar}
            onChange={(e) => setForm({ ...form, avatar: e.target.value })}
            disabled={!editing}
            placeholder="https://…"
          />
        </label>
        {editing && (
          <div className="flex gap-2 sm:col-span-2">
            <button className="btn-primary btn-sm" disabled={saving}>
              {saving ? <Spinner /> : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setForm({ name: user.name, phone: user.phone || '', avatar: user.avatar || '' });
              }}
              className="btn-secondary btn-sm"
            >
              Cancel
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

const blankAddress = {
  label: 'Home',
  fullName: '',
  phone: '',
  pinCode: '',
  house: '',
  street: '',
  landmark: '',
  city: '',
  state: '',
  country: 'India',
};

export function Addresses() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);

  const fillFromGps = async () => {
    setLocating(true);
    try {
      const loc = await locateAddress();
      setForm((f) => ({
        ...(f || blankAddress),
        fullName: f?.fullName || user?.name || '',
        phone: f?.phone || user?.phone || '',
        pinCode: loc.pinCode || f?.pinCode || '',
        city: loc.city || f?.city || '',
        state: loc.state || f?.state || '',
        street: loc.street || f?.street || '',
        house: loc.house || f?.house || '',
        landmark: loc.landmark || f?.landmark || '',
      }));
      toast.success('Location filled. Add the house or flat number.');
    } catch (err) {
      toast.error(err.message || 'Could not find your location');
    } finally {
      setLocating(false);
    }
  };

  const fillFromPin = async (pin) => {
    try {
      const info = await pinLookup(pin);
      setForm((f) => (f ? { ...f, city: f.city || info.city, state: f.state || info.state } : f));
    } catch {
      /* the PIN may be new; the user can type the city */
    }
  };

  const load = async () => {
    try {
      const res = await api.get('/auth/me');
      setAddresses(res.data.user?.addresses || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErrors({});
    try {
      const payload = { ...form };
      const id = payload._id;
      delete payload._id;
      const res = id
        ? await api.patch(`/account/addresses/${id}`, payload)
        : await api.post('/account/addresses', payload);
      setAddresses(res.data.addresses);
      setForm(null);
      await refreshUser();
      toast.success(res.data.updated ? 'Address updated' : 'Address saved');
    } catch (err) {
      const e2 = apiError(err);
      setErrors(e2.fields || {});
      toast.error(e2.message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      const res = await api.delete(`/account/addresses/${id}`);
      setAddresses(res.data.addresses);
      await refreshUser();
      toast.info('Address deleted');
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  const setDefault = async (id) => {
    try {
      const res = await api.post(`/account/addresses/${id}/default`);
      setAddresses(res.data.addresses);
      await refreshUser();
      toast.success('Default address updated');
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-[20px] font-bold">Saved addresses</h1>
          <p className="mt-1 text-[12.5px] text-muted">Up to five addresses for faster checkout.</p>
        </div>
        {!form && (
          <div className="flex flex-wrap gap-2">
            <button onClick={fillFromGps} disabled={locating} className="btn-secondary btn-sm">
              {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} Use my location
            </button>
            <button
              onClick={() => setForm({ ...blankAddress, fullName: user?.name || '', phone: user?.phone || '' })}
              className="btn-primary btn-sm"
            >
              <Plus size={14} /> Add address
            </button>
          </div>
        )}
      </div>

      {form && (
        <form onSubmit={save} className="mb-5 rounded-2xl border border-line bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas p-3">
            <p className="flex items-center gap-1.5 text-[12px] text-muted">
              <MapPin size={14} className="text-brand" /> Let the phone fill the address for you.
            </p>
            <button type="button" onClick={fillFromGps} disabled={locating} className="btn-dark btn-sm">
              {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} Use my current location
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ['fullName', 'Full name'],
              ['phone', 'Mobile number'],
              ['pinCode', 'PIN code'],
              ['house', 'House / flat / building'],
              ['street', 'Street / area'],
              ['landmark', 'Landmark (optional)'],
            ].map(([key, label]) => (
              <label key={key} className="block">
                <span className="label">{label}</span>
                <input
                  className={`input ${errors[key] ? 'input-error' : ''}`}
                  value={form[key] || ''}
                  onChange={(e) => {
                    const value = key === 'pinCode' ? e.target.value.replace(/\D/g, '').slice(0, 6) : e.target.value;
                    setForm({ ...form, [key]: value });
                    if (key === 'pinCode' && /^[1-9]\d{5}$/.test(value)) fillFromPin(value);
                  }}
                  inputMode={key === 'pinCode' || key === 'phone' ? 'numeric' : undefined}
                />
                {errors[key] && <span className="field-error">{errors[key]}</span>}
              </label>
            ))}
            <div className="sm:col-span-2">
              <CitySelect
                city={form.city}
                state={form.state}
                error={errors.city || errors.state}
                onChange={({ city, state }) => setForm({ ...form, city, state })}
              />
            </div>
            <label className="block">
              <span className="label">Label</span>
              <select className="input" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })}>
                {['Home', 'Work', 'Other'].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button className="btn-primary btn-sm">Save address</button>
            <button type="button" onClick={() => setForm(null)} className="btn-secondary btn-sm">
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-24 rounded-xl skeleton" />
      ) : addresses.length === 0 && !form ? (
        <div className="rounded-2xl border border-line bg-white p-8 text-center">
          <MapPin size={22} className="mx-auto text-muted" />
          <p className="mt-2 text-[13px] font-medium">No saved addresses</p>
          <p className="mt-1 text-[12px] text-muted">Add one now, or save it during checkout.</p>
          <button onClick={fillFromGps} disabled={locating} className="btn-primary btn-sm mt-4">
            {locating ? <Loader2 size={14} className="animate-spin" /> : <LocateFixed size={14} />} Use my current location
          </button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <div key={a._id} className="rounded-2xl border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[13px] font-semibold">
                  {a.fullName}
                  <span className="ml-2 rounded bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-muted">{a.label}</span>
                  {a.isDefault && (
                    <span className="ml-1 rounded bg-success/10 px-1.5 py-0.5 text-[10px] font-medium text-success">Default</span>
                  )}
                </p>
                <div className="flex gap-1">
                  <button onClick={() => setForm(a)} aria-label="Edit address" className="rounded p-1.5 text-muted hover:text-ink">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => remove(a._id)} aria-label="Delete address" className="rounded p-1.5 text-muted hover:text-danger">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
                {a.house}, {a.street}
                {a.landmark ? `, ${a.landmark}` : ''}
                <br />
                {a.city}, {a.state} — {a.pinCode}
                <br />
                {a.phone}
              </p>
              {!a.isDefault && (
                <button onClick={() => setDefault(a._id)} className="mt-2 text-[11.5px] font-semibold text-brand hover:underline">
                  Set as default
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const TABS = [
  ['all', 'All'],
  ['active', 'In progress'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
];

/** Days left in the 7 day return window, or null when the order is not delivered. */
function returnDaysLeft(order) {
  if (!order || order.status !== 'delivered') return null;
  const at = order.statusHistory?.find((h) => h.status === 'delivered')?.at || order.updatedAt;
  if (!at) return null;
  return Math.max(0, 7 - Math.floor((Date.now() - new Date(at).getTime()) / 86400000));
}

export function Orders() {
  const [tab, setTab] = useState('all');
  const { data, loading } = useAccountFetch(`/orders?status=${tab}`, [tab]);
  const orders = data?.orders || [];

  return (
    <div>
      <h1 className="font-display text-[20px] font-bold">Your orders</h1>
      <p className="mt-1 text-[12.5px] text-muted">Track, cancel or return an order.</p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-full border px-3 py-1.5 text-[12px] font-medium transition ${
              tab === key ? 'border-ink bg-ink text-white' : 'border-line text-ink/75 hover:border-ink/30'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="mt-4 space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl skeleton" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-line bg-white p-10 text-center">
          <Package size={22} className="mx-auto text-muted" />
          <p className="mt-2 text-[13px] font-medium">No orders in this tab</p>
          <Link to="/shop" className="btn-primary btn-sm mt-3">
            Shop now
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((o) => (
            <li key={o._id} className="rounded-2xl border border-line bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                <div>
                  <p className="text-[12.5px] font-semibold">{o.orderNumber}</p>
                  <p className="text-[11px] text-muted">Placed {shortDate(o.createdAt)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${statusTone[o.status]}`}>
                  {orderStatusLabel[o.status]}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="flex -space-x-2">
                  {o.items.slice(0, 3).map((i) => (
                    <img key={i._id} src={i.image} alt="" className="h-12 w-12 rounded-lg border-2 border-white object-cover" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-[12.5px] font-medium">
                    {o.items.map((i) => i.name).join(', ')}
                  </p>
                  <p className="text-[11px] text-muted">
                    {o.items.length} item{o.items.length > 1 ? 's' : ''} · {inr(o.total)}
                  </p>
                  {returnDaysLeft(o) !== null && (
                    <p
                      className={`mt-1 inline-flex items-center gap-1 text-[11px] font-medium ${
                        returnDaysLeft(o) > 0 ? 'text-success' : 'text-muted'
                      }`}
                    >
                      <RotateCcw size={11} />
                      {returnDaysLeft(o) > 0
                        ? `Return window: ${returnDaysLeft(o)} day${returnDaysLeft(o) === 1 ? '' : 's'} left`
                        : 'Return window closed'}
                    </p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Link to={`/account/orders/${o._id}#tracking`} className="btn-dark btn-sm">
                    <Truck size={13} /> Track
                  </Link>
                  <Link to={`/account/orders/${o._id}`} className="btn-secondary btn-sm">
                    Details
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TRACK_STEPS = ['pending', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'];

const RETURN_REASONS = [
  'Size did not fit',
  'Item is damaged',
  'Wrong item delivered',
  'Item is not as described',
  'Quality is not good',
  'Changed my mind',
];

export function OrderDetail() {
  const { orderId } = useParams();
  const toast = useToast();
  const { data, loading, reload } = useAccountFetch(`/orders/${orderId}`, [orderId]);
  const order = data?.order;

  const [returnOpen, setReturnOpen] = useState(false);
  const [returnForm, setReturnForm] = useState({ type: 'refund', reason: RETURN_REASONS[0], note: '' });
  const [returnBusy, setReturnBusy] = useState(false);

  // The Track button in My orders opens this page with #tracking.
  useEffect(() => {
    if (window.location.hash !== '#tracking' || !order) return;
    document.getElementById('tracking')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [order]);

  const stepIndex = order ? TRACK_STEPS.indexOf(order.status) : -1;
  const canCancel = order && ['pending', 'confirmed', 'processing'].includes(order.status);
  const deliveredAt = order?.statusHistory?.find((h) => h.status === 'delivered')?.at || order?.updatedAt;
  const returnDaysLeft = deliveredAt
    ? Math.max(0, 7 - Math.floor((Date.now() - new Date(deliveredAt).getTime()) / 86400000))
    : 0;
  const canReturn = Boolean(order && order.status === 'delivered' && returnDaysLeft > 0);
  const returnState =
    order && ['return_requested', 'exchange_requested', 'returned', 'exchanged', 'refunded'].includes(order.status)
      ? order.status
      : '';

  const cancel = async () => {
    const reason = window.prompt('Why are you cancelling this order?', 'Changed my mind');
    if (reason === null) return;
    try {
      await api.post(`/orders/${orderId}/cancel`, { reason });
      toast.success('Order cancelled');
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    }
  };

  const submitReturn = async (e) => {
    e.preventDefault();
    setReturnBusy(true);
    const reason = returnForm.note.trim()
      ? `${returnForm.reason} — ${returnForm.note.trim()}`
      : returnForm.reason;
    try {
      await api.post(`/orders/${orderId}/return`, { reason, type: returnForm.type });
      toast.success(
        returnForm.type === 'exchange'
          ? 'Replacement requested. We will collect the parcel in 2-4 days.'
          : 'Return requested. We will collect the parcel in 2-4 days.'
      );
      setReturnOpen(false);
      reload();
    } catch (err) {
      toast.error(apiError(err).message);
    } finally {
      setReturnBusy(false);
    }
  };

  if (loading)
    return (
      <div className="space-y-2">
        <div className="h-24 rounded-xl skeleton" />
        <div className="h-40 rounded-xl skeleton" />
      </div>
    );

  if (!order)
    return (
      <div className="rounded-2xl border border-line bg-white p-8 text-center">
        <p className="text-[13px]">Order not found.</p>
        <Link to="/account/orders" className="btn-primary btn-sm mt-3">
          Back to orders
        </Link>
      </div>
    );

  return (
    <div>
      <Link to="/account/orders" className="text-[12px] font-medium text-muted hover:text-ink">
        ← All orders
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[20px] font-bold">{order.orderNumber}</h1>
          <p className="mt-1 text-[12px] text-muted">
            Placed {dateTime(order.createdAt)} · {order.items.length} item{order.items.length > 1 ? 's' : ''}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${statusTone[order.status]}`}>
          {orderStatusLabel[order.status]}
        </span>
      </div>

      {returnState && (
        <div className="mt-4 rounded-2xl border border-line bg-white p-4">
          <div className="flex items-start gap-2.5">
            <RotateCcw size={16} className="mt-0.5 shrink-0 text-brand" />
            <div className="flex-1 text-[12.5px]">
              <p className="font-semibold">
                {order.returnType === 'exchange'
                  ? returnState === 'exchanged'
                    ? 'Replacement sent'
                    : 'Replacement requested'
                  : returnState === 'return_requested'
                    ? 'Return requested'
                    : returnState === 'returned'
                      ? 'Return complete'
                      : 'Refund done'}
              </p>
              <p className="mt-0.5 leading-5 text-muted">
                {returnState === 'return_requested'
                  ? 'Our courier will collect the parcel in 2-4 days. Keep the item in its original packing.'
                  : returnState === 'exchange_requested'
                    ? 'We will collect the item and send the replacement to the same address.'
                    : returnState === 'exchanged'
                      ? 'The replacement is on its way.'
                      : returnState === 'returned'
                        ? 'We received the item. The refund is on its way.'
                        : 'The money went back to your payment method. It can take 5-7 business days to show.'}
              </p>
              {order.returnReason && <p className="mt-1 text-[11.5px] text-muted">Reason: {order.returnReason}</p>}
            </div>
          </div>

          <ol className="mt-3 space-y-1.5 border-t border-line pt-3 text-[11.5px]">
            {[
              ['Requested', order.statusHistory?.find((h) => ['return_requested', 'exchange_requested'].includes(h.status))?.at || order.createdAt],
              ['Pickup', order.returnPickupAt],
              [order.returnType === 'exchange' ? 'Replacement' : 'Refund', order.refundedAt || (returnState === 'returned' ? order.updatedAt : null)],
            ].map(([label, at]) => (
              <li key={label} className="flex items-center justify-between gap-2">
                <span className={at ? 'font-medium text-ink' : 'text-muted'}>{label}</span>
                <span className="text-muted">
                  {at ? shortDate(at) : order.returnType === 'exchange' ? 'After pickup' : 'After pickup'}
                </span>
              </li>
            ))}
            {order.returnType !== 'exchange' && (
              <li className="flex items-center justify-between gap-2">
                <span className="font-medium text-ink">Refund status</span>
                <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${order.refundStatus === 'completed' ? 'bg-success/10 text-success' : 'bg-warn/10 text-[#8a5c10]'}`}>
                  {order.refundStatus === 'completed' ? 'Refunded' : order.refundStatus === 'processing' ? 'Processing' : 'Pending'}
                </span>
              </li>
            )}
          </ol>
        </div>
      )}

      {['pending', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered'].includes(order.status) && (
        <div id="tracking" className="mt-5 scroll-mt-32 rounded-2xl border border-line bg-white p-5">
          <p className="mb-4 flex items-center gap-1.5 text-[12.5px] font-semibold">
            <Truck size={15} /> Tracking
          </p>
          <ol className="flex flex-wrap gap-y-4">
            {TRACK_STEPS.map((s, i) => {
              const done = i <= stepIndex;
              return (
                <li key={s} className="relative flex flex-1 basis-1/3 flex-col items-center text-center sm:basis-auto">
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold ${
                      done ? 'bg-success text-white' : 'bg-canvas text-muted'
                    }`}
                  >
                    {done ? <Check size={13} /> : i + 1}
                  </span>
                  <span className={`mt-1.5 text-[10.5px] ${done ? 'font-medium text-ink' : 'text-muted'}`}>
                    {orderStatusLabel[s]}
                  </span>
                  {i < TRACK_STEPS.length - 1 && <span className={`absolute left-1/2 top-3.5 hidden h-px w-full sm:block ${done ? 'bg-success/40' : 'bg-line'}`} />}
                </li>
              );
            })}
          </ol>
          {order.trackingId && (
            <p className="mt-4 text-[12px] text-muted">
              Carrier tracking ID: <span className="font-semibold text-ink">{order.trackingId}</span>
            </p>
          )}
          <p className="mt-1 text-[12px] text-muted">
            {order.status === 'delivered'
              ? `Delivered on ${shortDate(deliveredAt)}`
              : `Estimated delivery ${shortDate(order.estimatedDelivery)}`}
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="rounded-2xl border border-line bg-white">
          <ul className="divide-y divide-line">
            {order.items.map((i) => (
              <li key={i._id} className="flex items-center gap-3 p-4">
                <img src={i.image} alt={i.name} className="h-16 w-16 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <Link to={`/product/${i.slug}`} className="line-clamp-1 text-[13px] font-medium hover:text-brand">
                    {i.name}
                  </Link>
                  <p className="text-[11px] text-muted">{i.brand}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {[i.variant?.color, i.variant?.size].filter(Boolean).join(' · ')}
                    {i.variant?.color || i.variant?.size ? ' · ' : ''}Qty {i.quantity}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold">{inr(i.lineTotal)}</p>
                  <p className="text-[11px] text-muted">{inr(i.unitPrice)} each</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="border-t border-line p-4">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Status history</p>
            <ul className="space-y-2">
              {order.statusHistory.map((h, i) => (
                <li key={i} className="flex items-start gap-2 text-[12px]">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/40" />
                  <span className="flex-1">
                    <span className="font-medium">{orderStatusLabel[h.status] || h.status}</span>
                    {h.note ? <span className="text-muted"> — {h.note}</span> : null}
                    <span className="block text-[11px] text-muted">{dateTime(h.at)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Price breakdown</p>
            <dl className="mt-2 space-y-1.5 text-[12.5px]">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd>{inr(order.itemsTotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-success">
                  <dt>Discount {order.couponCode && `(${order.couponCode})`}</dt>
                  <dd>− {inr(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-muted">Shipping</dt>
                <dd>{order.shipping === 0 ? 'Free' : inr(order.shipping)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">GST included</dt>
                <dd>{inr(order.tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-1.5 text-[14px] font-bold">
                <dt>Total</dt>
                <dd>{inr(order.total)}</dd>
              </div>
            </dl>
            <Link to={`/invoice/${order._id}`} className="btn-secondary btn-sm mt-3 w-full">
              <FileText size={14} /> Download invoice
            </Link>
          </div>

          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Shipping address</p>
            <p className="mt-1.5 text-[12.5px] font-medium">{order.address.fullName}</p>
            <p className="mt-0.5 text-[12px] leading-5 text-muted">
              {order.address.house}, {order.address.street}
              {order.address.landmark ? `, ${order.address.landmark}` : ''}
              <br />
              {order.address.city}, {order.address.state} — {order.address.pinCode}
            </p>
            <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</p>
            <p className="text-[12px] text-muted">
              {order.paymentMethod === 'cod'
                ? 'Cash on delivery'
                : order.paymentMethod === 'paylater'
                  ? `Pay later${order.payLaterDueAt ? ` · due ${shortDate(order.payLaterDueAt)}` : ''}`
                  : `Online${order.paymentPlan ? ` · ${order.paymentPlan}` : ''}`}{' '}
              · {order.paymentStatus}
              {order.paymentReference && <span className="block break-all text-[10.5px]">{order.paymentReference}</span>}
            </p>
          </div>

          {(canCancel || canReturn) && (
            <div className="flex flex-col gap-2">
              {canCancel && (
                <button onClick={cancel} className="btn-secondary btn-sm">
                  Cancel order
                </button>
              )}
              {canReturn && (
                <>
                  <button onClick={() => setReturnOpen(true)} className="btn-secondary btn-sm">
                    Return or replace
                  </button>
                  <p className="text-center text-[11px] text-muted">
                    {returnDaysLeft} day{returnDaysLeft === 1 ? '' : 's'} left to return
                  </p>
                </>
              )}
            </div>
          )}

          <p className="flex items-start gap-1.5 text-[11px] text-muted">
            <AlertCircle size={13} className="mt-0.5 shrink-0" />
            Need help with this order? Write to support@novamart.example and include the order number.
          </p>
        </div>
      </div>

      {returnOpen && (
        <div className="fixed inset-0 z-[95] grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Return request">
          <button className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" onClick={() => setReturnOpen(false)} aria-label="Close" />
          <form onSubmit={submitReturn} className="relative w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-lift">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-[17px] font-bold">Return or replace</h2>
                <p className="mt-1 text-[12px] text-muted">
                  Order {order.orderNumber}. Pick a reason and we will collect the parcel.
                </p>
              </div>
              <button type="button" onClick={() => setReturnOpen(false)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-canvas" aria-label="Close">
                <X size={17} />
              </button>
            </div>

            <label className="mt-4 block">
              <span className="label">Reason</span>
              <select
                className="input"
                value={returnForm.reason}
                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
              >
                {RETURN_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>

            <label className="mt-3 block">
              <span className="label">What went wrong? (optional)</span>
              <textarea
                className="input min-h-20"
                value={returnForm.note}
                onChange={(e) => setReturnForm({ ...returnForm, note: e.target.value })}
                placeholder="Tell us more so we can help faster."
              />
            </label>

            <ul className="mt-3 space-y-1 rounded-xl bg-canvas p-3 text-[11.5px] text-muted">
              <li>Free pickup in 2-4 days.</li>
              <li>Keep the tags and the original packing.</li>
              <li>Refund in 5-7 business days after pickup.</li>
            </ul>

            <div className="mt-4 flex gap-2">
              <button className="btn-primary btn-sm" disabled={returnBusy}>
                {returnBusy ? <Spinner /> : 'Request return'}
              </button>
              <button type="button" onClick={() => setReturnOpen(false)} className="btn-secondary btn-sm">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function AccountWishlist() {
  return <Wishlist />;
}

export function Notifications() {
  const { user } = useAuth();
  const items = [
    {
      id: 1,
      title: 'Order updates',
      text: 'Shipping and delivery updates for your orders.',
      channel: 'Email + SMS',
      on: true,
    },
    { id: 2, title: 'Price drops', text: 'When a saved item drops in price.', channel: 'Email', on: true },
    { id: 3, title: 'New arrivals', text: 'A short weekly list of new products.', channel: 'Email', on: Boolean(user.newsletter) },
    { id: 4, title: 'Back in stock', text: 'When an out of stock item returns.', channel: 'Email', on: true },
  ];
  const toast = useToast();
  const [state, setState] = useState(items.map((i) => ({ ...i })));

  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <h1 className="font-display text-[20px] font-bold">Notifications</h1>
      <p className="mt-1 text-[12.5px] text-muted">
        Choose what we send. Transactional messages (orders, payments) are always on.
      </p>
      <ul className="mt-4 divide-y divide-line">
        {state.map((n) => (
          <li key={n.id} className="flex items-center justify-between gap-4 py-3.5">
            <div>
              <p className="text-[13px] font-medium">{n.title}</p>
              <p className="text-[11.5px] text-muted">
                {n.text} · {n.channel}
              </p>
            </div>
            <button
              role="switch"
              aria-checked={n.on}
              onClick={() =>
                setState((s) => s.map((x) => (x.id === n.id ? { ...x, on: !x.on } : x)))
              }
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${n.on ? 'bg-brand' : 'bg-line'}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  n.on ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </button>
          </li>
        ))}
      </ul>
      <button onClick={() => toast.success('Notification settings saved')} className="btn-primary btn-sm mt-3">
        Save settings
      </button>
      <p className="mt-3 text-[11px] text-muted">
        This demo stores preferences in this browser. Connect an email provider to deliver them.
      </p>
    </div>
  );
}

export function Security() {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSaving(true);
    try {
      await api.patch('/account/password', form);
      toast.success('Password updated');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      const e2 = apiError(err);
      setErrors(e2.fields);
      toast.error(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="rounded-2xl border border-line bg-white p-5">
        <h1 className="font-display text-[20px] font-bold">Security</h1>
        <p className="mt-1 text-[12.5px] text-muted">Change your password. Sessions expire automatically.</p>

        <form onSubmit={submit} className="mt-4 grid max-w-md gap-3">
          <label className="block">
            <span className="label">Current password</span>
            <input
              type="password"
              className={`input ${errors.currentPassword ? 'input-error' : ''}`}
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              autoComplete="current-password"
            />
            {errors.currentPassword && <span className="field-error">{errors.currentPassword}</span>}
          </label>
          <label className="block">
            <span className="label">New password</span>
            <input
              type="password"
              className={`input ${errors.newPassword ? 'input-error' : ''}`}
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              autoComplete="new-password"
            />
            {errors.newPassword && <span className="field-error">{errors.newPassword}</span>}
          </label>
          <label className="block">
            <span className="label">Confirm new password</span>
            <input
              type="password"
              className={`input ${errors.confirmPassword ? 'input-error' : ''}`}
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              autoComplete="new-password"
            />
            {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
          </label>
          <button className="btn-primary btn-sm w-fit" disabled={saving}>
            {saving ? <Spinner /> : 'Update password'}
          </button>
        </form>
      </div>

      <div className="mt-3 rounded-2xl border border-line bg-white p-5">
        <p className="text-[13px] font-semibold">Session details</p>
        <ul className="mt-2 space-y-2 text-[12.5px] text-muted">
          <li className="flex items-center justify-between">
            <span>Access token</span>
            <span className="font-medium text-ink">HttpOnly cookie, 15 minutes</span>
          </li>
          <li className="flex items-center justify-between">
            <span>Refresh token</span>
            <span className="font-medium text-ink">HttpOnly cookie, 7 days</span>
          </li>
          <li className="flex items-center justify-between">
            <span>Cross-site protection</span>
            <span className="font-medium text-ink">SameSite + CSRF token</span>
          </li>
        </ul>
      </div>
    </div>
  );
}
