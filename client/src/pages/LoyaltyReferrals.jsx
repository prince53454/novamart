import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api, { apiError } from '../lib/api';

export default function LoyaltyReferrals() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [code, setCode] = useState('');
  const [invites, setInvites] = useState([]);

  useEffect(() => {
    if (!user) return;
    api.get('/loyalty').then((r) => { setBalance(r.data.balance || 0); setTransactions(r.data.history || []); }).catch(() => setBalance(0));
    api.get('/referrals').then((r) => { setCode(r.data.code || ''); setInvites(r.data.history || []); setReferrals(r.data.history || []); }).catch(() => { setInvites([]); });
  }, [user]);

  const share = () => {
    navigator.share ? navigator.share({ title: 'Join NovaMart', text: 'Use my referral code: ' + code }) : alert('Copy this code: ' + code);
  };

  return (
    <div className="rounded-2xl border border-line bg-white p-6">
      <h1 className="font-display text-[22px] font-bold mb-4">Loyalty &amp; Referrals</h1>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Loyalty card */}
        <div>
          <h2 className="font-semibold text-[13px] text-muted mb-3">Your balance</h2>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-display font-bold">{balance}</span>
            <span className="text-[12px] text-muted">points</span>
          </div>
          <p className="text-[11px] text-muted mt-1">Earn points on purchases, referrals and reviews.</p>
          <button
            onClick={() => navigate('/account')}
            className="mt-3 btn-primary btn-sm w-full text-[11px] font-medium hover:text-brand"
          >
            View all transactions
          </button>
        </div>

        {/* Referral card */}
        <div>
          <h2 className="font-semibold text-[13px] text-muted mb-3">Referral program</h2>
          <div className="border rounded-lg p-4 bg-canvas/50">
            <div className="font-display text-3xl font-bold text-brand mb-1">{code || '—'}</div>
            <p className="text-[11px] text-muted mb-2">Share this code to earn 200 points per first-order.</p>
            <input
              value={code || ''}
              readOnly
              className="w-full border rounded-lg px-3 py-2 focus:outline-none focus:border-brand mt-2"
            />
            <button
              onClick={share}
              className="mt-2 btn-secondary btn-sm w-full text-[11px] font-medium"
            >
              Share
            </button>
          </div>
          <div className="mt-4 text-[11px] text-muted">
            {invites.length} invite{invites.length !== 1 ? 's' : ''} ·
            {invites.filter((i) => i.status === 'completed').length} conversion
          </div>
        </div>
      </div>

      {/* Invited friends list */}
      <div className="mt-6">
        <h2 className="font-semibold text-[13px] text-muted mb-3">Your invites</h2>
        {invites.length === 0 ? (
          <p className="text-muted">No invites yet. Share your code above.</p>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {invites.map((i) => (
              <div
                key={i.id}
                className="rounded-lg p-3 border border-line bg-canvas/50"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[12px] font-medium">{i.name || 'Friend'}</span>
                  <span className="text-[10px] bg-success/10 px-2 py-0.5 rounded text-success">
                    {i.status}
                  </span>
                </div>
                <p className="text-[11px] text-muted">
                  {i.email} · {i.pointsEarned ? `${i.pointsEarned} points earned` : 'Pending'}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}