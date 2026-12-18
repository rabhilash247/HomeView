import { useState } from 'react';
import { Building2, CheckCircle2, Plus, Smartphone, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/app/AuthProvider';
import { maskEmail, sendWalletEmailOtp, verifyWalletEmailOtp } from './emailOtp';
import type { PayoutMethod, WalletService } from '@/services/wallet';

interface PayoutMethodsCardProps {
  service: WalletService;
  methods: PayoutMethod[];
  onToast: (msg: string) => void;
}

export function PayoutMethodsCard({ service, methods, onToast }: PayoutMethodsCardProps) {
  const { user } = useAuth();
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [methodType, setMethodType] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleRemove = async (id: string, masked: string) => {
    setBusy(true);
    try {
      await service.removePayoutMethod(id);
      setConfirmRemoveId(null);
      onToast(`Removed ${masked}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not remove account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async () => {
    setErr(null);
    setOtpSending(true);
    try {
      await sendWalletEmailOtp(user?.email);
      setOtpSent(true);
      onToast(`OTP sent to ${maskEmail(user?.email ?? '')}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleAdd = async () => {
    setErr(null);
    setBusy(true);
    try {
      if (user?.email) {
        await verifyWalletEmailOtp(user.email, otpCode);
      }
      const created = await service.addPayoutMethod({
        type: methodType,
        upiId,
        holderName,
        accountNumber,
        confirmAccountNumber,
        ifsc,
        otpCode,
      });
      setAdding(false);
      setUpiId('');
      setHolderName('');
      setAccountNumber('');
      setConfirmAccountNumber('');
      setIfsc('');
      setOtpCode('');
      setOtpSent(false);
      onToast(`Added ${created.maskedDetail}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not add account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card variant="surface" className="p-5 border border-white/10 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Where I get paid</h2>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#60a5fa] hover:text-white min-h-[36px] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add UPI or bank
          </button>
        )}
      </div>

      {methods.length === 0 ? (
        <p className="text-xs text-neutral-400">No account added yet.</p>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {methods.map((m) => (
            <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-full bg-white/[0.06] flex items-center justify-center shrink-0">
                  {m.type === 'upi' ? (
                    <Smartphone className="w-4 h-4 text-[#60a5fa]" />
                  ) : (
                    <Building2 className="w-4 h-4 text-[#60a5fa]" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-white">{m.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium inline-flex items-center gap-1 ${
                        m.verified
                          ? 'bg-[#34c759]/15 text-[#34c759]'
                          : 'bg-[#ffb020]/15 text-[#ffb020]'
                      }`}
                    >
                      {m.verified && <CheckCircle2 className="w-3 h-3" />}
                      {m.verified ? 'Verified' : 'Checking…'}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 truncate mt-0.5">{m.maskedDetail}</p>
                </div>
              </div>

              {confirmRemoveId === m.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] text-neutral-400">Remove this?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleRemove(m.id, m.maskedDetail)}
                    className="min-h-[36px] px-3 rounded-full bg-[#ff453a]/20 border border-[#ff453a]/40 text-xs font-semibold text-[#ff453a] cursor-pointer"
                  >
                    Yes, remove
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveId(null)}
                    className="min-h-[36px] px-2 text-xs text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveId(m.id)}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs text-neutral-400 hover:text-[#ff453a] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {adding && (
        <div className="p-4 rounded-2xl bg-[#121314] border border-white/10 flex flex-col gap-3 text-xs">
          <div className="flex items-center gap-2">
            {(['upi', 'bank'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={methodType === t}
                onClick={() => setMethodType(t)}
                className={`min-h-[36px] px-4 rounded-full border text-xs font-medium cursor-pointer ${
                  methodType === t
                    ? 'bg-white text-black border-white font-semibold'
                    : 'bg-white/[0.04] border-white/10 text-neutral-300'
                }`}
              >
                {t === 'upi' ? 'PhonePe / UPI' : 'Bank'}
              </button>
            ))}
          </div>

          {methodType === 'upi' ? (
            <label className="flex flex-col gap-1.5 text-neutral-300">
              PhonePe / UPI ID
              <input
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@ybl"
                className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
              />
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {['@ybl', '@ibl', '@axl'].map((suffix) => (
                  <button
                    key={suffix}
                    type="button"
                    onClick={() => {
                      const base = upiId.split('@')[0] || 'yourname';
                      setUpiId(`${base}${suffix}`);
                    }}
                    className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-neutral-300 cursor-pointer"
                  >
                    PhonePe {suffix}
                  </button>
                ))}
              </div>
            </label>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-neutral-300">
                Account holder name
                <input
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-neutral-300">
                IFSC code
                <input
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white uppercase"
                />
              </label>
              <label className="flex flex-col gap-1 text-neutral-300">
                Account number
                <input
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                  className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                />
              </label>
              <label className="flex flex-col gap-1 text-neutral-300">
                Confirm account number
                <input
                  inputMode="numeric"
                  value={confirmAccountNumber}
                  onChange={(e) => setConfirmAccountNumber(e.target.value.replace(/\D/g, ''))}
                  className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                />
              </label>
            </div>
          )}

          <div className="flex flex-col gap-1.5 text-neutral-300">
            <span>Email OTP ({user?.email ? maskEmail(user.email) : 'your email'})</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={otpSending || otpSent}
                onClick={handleSendOtp}
                className={`h-10 px-4 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                  otpSent
                    ? 'bg-white/[0.06] border border-white/15 text-neutral-300 cursor-default'
                    : 'bg-white hover:bg-neutral-200 text-black cursor-pointer disabled:opacity-50'
                }`}
              >
                {otpSending ? 'Sending…' : otpSent ? 'Sent OTP' : 'Send OTP'}
              </button>
              {otpSent && (
                <>
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="h-10 w-44 px-3.5 rounded-xl bg-white/[0.04] border border-white/15 text-sm text-white tracking-[0.25em] tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={otpSending}
                    onClick={handleSendOtp}
                    className="text-[11.5px] text-neutral-400 hover:text-white cursor-pointer px-1"
                  >
                    Resend
                  </button>
                </>
              )}
            </div>
          </div>

          {err && (
            <p role="alert" className="text-xs text-[#ff453a]">
              {err}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={handleAdd}
              className="min-h-[44px] px-5 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save account'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdding(false);
                setErr(null);
              }}
              className="min-h-[44px] px-3 text-xs text-neutral-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
