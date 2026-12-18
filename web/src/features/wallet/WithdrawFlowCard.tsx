import { useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { useAuth } from '@/app/AuthProvider';
import { supabase } from '@/lib/supabase';
import { maskEmail, sendWalletEmailOtp, verifyWalletEmailOtp } from './emailOtp';
import {
  WALLET_CONFIG,
  formatPaiseInr,
  validateWithdrawalRequest,
  type PayoutMethod,
  type WalletService,
  type WithdrawalRecord,
} from '@/services/wallet';

interface WithdrawFlowCardProps {
  service: WalletService;
  availablePaise: number;
  methods: PayoutMethod[];
  withdrawals: WithdrawalRecord[];
  isOffline: boolean;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export function WithdrawFlowCard({
  service,
  availablePaise,
  methods,
  withdrawals,
  isOffline,
  onClose,
  onToast,
}: WithdrawFlowCardProps) {
  const { user } = useAuth();
  const amountErrId = useId();
  const codeErrId = useId();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const defaultRupees = Math.min(500, Math.floor(availablePaise / 100));
  const [amountText, setAmountText] = useState(String(Math.max(100, defaultRupees)));
  const [selectedMethodId, setSelectedMethodId] = useState<string>(methods[0]?.id ?? '');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);
  const [activeWithdrawalId, setActiveWithdrawalId] = useState<string | null>(null);
  const [announcedDone, setAnnouncedDone] = useState<string | null>(null);

  // Inline "Add UPI or bank account" form inside Step 2
  const [addingMethod, setAddingMethod] = useState(false);
  const [newMethodType, setNewMethodType] = useState<'upi' | 'bank'>('upi');
  const [newUpi, setNewUpi] = useState('');
  const [newHolder, setNewHolder] = useState('');
  const [newAcc, setNewAcc] = useState('');
  const [newAccConfirm, setNewAccConfirm] = useState('');
  const [newIfsc, setNewIfsc] = useState('');
  const [newMethodOtp, setNewMethodOtp] = useState('');
  const [newMethodOtpSent, setNewMethodOtpSent] = useState(false);
  const [newMethodOtpSending, setNewMethodOtpSending] = useState(false);
  const [addMethodErr, setAddMethodErr] = useState<string | null>(null);
  const [addMethodBusy, setAddMethodBusy] = useState(false);

  useEffect(() => {
    if (!selectedMethodId && methods[0]) {
      setSelectedMethodId(methods[0].id);
    }
  }, [methods, selectedMethodId]);

  const parsedRupees = Number(amountText);
  const amountPaise = Number.isFinite(parsedRupees) ? Math.round(parsedRupees * 100) : 0;
  const selectedMethod = methods.find((m) => m.id === selectedMethodId) ?? null;

  const amountError =
    amountPaise <= 0
      ? 'Enter an amount to withdraw.'
      : amountPaise < WALLET_CONFIG.minWithdrawalPaise
        ? `The least you can withdraw is Rs ${WALLET_CONFIG.minWithdrawalPaise / 100}.`
        : amountPaise > availablePaise
          ? `The most you can withdraw is ${formatPaiseInr(availablePaise)}.`
          : amountPaise > WALLET_CONFIG.maxPerWithdrawalPaise
            ? `The most you can withdraw at once is ${formatPaiseInr(WALLET_CONFIG.maxPerWithdrawalPaise)}.`
            : null;

  const fullValidationError = validateWithdrawalRequest({
    amountPaise,
    availablePaise,
    withdrawals,
    method: selectedMethod,
  });

  const activeWithdrawal = activeWithdrawalId
    ? withdrawals.find((w) => w.id === activeWithdrawalId) ?? null
    : null;

  useEffect(() => {
    if (!activeWithdrawal) return;
    if (activeWithdrawal.status === 'sent' && announcedDone !== `${activeWithdrawal.id}_sent`) {
      setAnnouncedDone(`${activeWithdrawal.id}_sent`);
      onToast(
        `${formatPaiseInr(activeWithdrawal.amountPaise)} was sent to ${activeWithdrawal.methodMasked}.`
      );
    }
  }, [activeWithdrawal, announcedDone, onToast]);

  const handleSendAddMethodOtp = async () => {
    setAddMethodErr(null);
    setNewMethodOtpSending(true);
    try {
      await sendWalletEmailOtp(user?.email);
      setNewMethodOtpSent(true);
      onToast(`OTP sent to ${maskEmail(user?.email ?? '')}.`);
    } catch (err) {
      setAddMethodErr(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setNewMethodOtpSending(false);
    }
  };

  const handleAddInlineMethod = async () => {
    setAddMethodErr(null);
    setAddMethodBusy(true);
    try {
      if (user?.email) {
        await verifyWalletEmailOtp(user.email, newMethodOtp);
      }
      const created = await service.addPayoutMethod({
        type: newMethodType,
        upiId: newUpi,
        holderName: newHolder,
        accountNumber: newAcc,
        confirmAccountNumber: newAccConfirm,
        ifsc: newIfsc,
        otpCode: newMethodOtp,
      });
      setSelectedMethodId(created.id);
      setAddingMethod(false);
      setNewUpi('');
      setNewHolder('');
      setNewAcc('');
      setNewAccConfirm('');
      setNewIfsc('');
      setNewMethodOtp('');
      setNewMethodOtpSent(false);
      onToast(`Added ${created.maskedDetail}. Checking account…`);
    } catch (err) {
      setAddMethodErr(err instanceof Error ? err.message : 'Could not add account.');
    } finally {
      setAddMethodBusy(false);
    }
  };

  const handleSendWithdrawOtp = async () => {
    setSubmitErr(null);
    setOtpNotice(null);
    setOtpSending(true);
    try {
      await sendWalletEmailOtp(user?.email);
      setOtpSent(true);
      setOtpNotice(`6-digit OTP sent to ${maskEmail(user?.email ?? '')}.`);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleConfirmWithdrawal = async () => {
    if (submitting || isOffline) return;
    setSubmitErr(null);

    if (fullValidationError) {
      setSubmitErr(fullValidationError);
      return;
    }
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setSubmitErr('Tap Send OTP and enter the 6-digit code sent to your email.');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Verify real 6-digit Email OTP server-side with Supabase Auth
      if (user?.email) {
        await verifyWalletEmailOtp(user.email, otpCode);
      }

      const key = `wd_${Date.now()}_${amountPaise}_${selectedMethodId}`;

      // 2. Attempt real RazorpayX UPI payout via Supabase Edge Function when signed in
      if (supabase) {
        const { data, error } = await supabase.functions.invoke('wallet-payout', {
          body: {
            amount_paise: amountPaise,
            upi_id: selectedMethod?.maskedDetail ?? '',
            idempotency_key: key,
          },
        });
        if (error) {
          let detail = error.message;
          try {
            const ctx = (error as { context?: Response }).context;
            if (ctx) {
              const json = (await ctx.clone().json()) as { error?: string };
              if (json?.error) detail = json.error;
            }
          } catch {
            // keep default error
          }
          setSubmitErr(detail);
          return;
        }
        if (data?.ok) {
          const record = await service.requestWithdrawal({
            amountPaise,
            payoutMethodId: selectedMethodId,
            otpCode: otpCode.trim(),
            idempotencyKey: key,
          });
          setActiveWithdrawalId(record.id);
          setOtpCode('');
          setOtpSent(false);
          return;
        }
      }

      const record = await service.requestWithdrawal({
        amountPaise,
        payoutMethodId: selectedMethodId,
        otpCode: otpCode.trim(),
        idempotencyKey: key,
      });
      setActiveWithdrawalId(record.id);
      setOtpCode('');
      setOtpSent(false);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Could not start withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  // Progress tracker view after confirmation
  if (activeWithdrawal) {
    const isFailed = activeWithdrawal.status === 'failed';
    const stageIndex =
      activeWithdrawal.status === 'requested'
        ? 0
        : activeWithdrawal.status === 'processing'
          ? 1
          : 2;

    return (
      <Card variant="surface" className="p-5 md:p-6 border border-white/15">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-neutral-400">Withdrawal progress</p>
            <h2 className="text-lg font-semibold text-white mt-0.5 tabular-nums">
              {formatPaiseInr(activeWithdrawal.amountPaise)} to {activeWithdrawal.methodMasked}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdrawal tracker"
            className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div aria-live="polite" className="mt-5">
          {!isFailed ? (
            <div className="grid grid-cols-3 gap-2">
              {(['Requested', 'Processing', 'Sent'] as const).map((label, idx) => {
                const reached = idx <= stageIndex;
                const isDone = activeWithdrawal.status === 'sent' && idx === 2;
                return (
                  <div
                    key={label}
                    className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs ${
                      reached
                        ? isDone
                          ? 'border-[#34c759]/50 bg-[#34c759]/10 text-white'
                          : 'border-[#60a5fa]/50 bg-[#60a5fa]/10 text-white'
                        : 'border-white/10 bg-white/[0.02] text-neutral-500'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-[#34c759] text-black'
                          : reached
                            ? 'bg-[#60a5fa] text-black'
                            : 'bg-white/10 text-neutral-500'
                      }`}
                    >
                      {reached ? <Check className="w-3 h-3" /> : <span className="w-1.5 h-1.5 rounded-full bg-current" />}
                    </span>
                    <span className="font-medium">{label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#ff453a]/10 border border-[#ff453a]/35 flex flex-col gap-3">
              <div className="flex items-start gap-2.5 text-xs text-white">
                <AlertCircle className="w-4 h-4 text-[#ff453a] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">We could not send it. Your money is back in your wallet.</p>
                  <p className="text-neutral-300 mt-0.5">
                    Reference {activeWithdrawal.referenceCode} · {formatPaiseInr(activeWithdrawal.amountPaise)} returned.
                  </p>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveWithdrawalId(null);
                    setStep(1);
                    setSubmitErr(null);
                  }}
                  className="px-4 h-11 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer"
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          <p className="text-[11.5px] text-neutral-400 mt-4">
            Receipt reference: <span className="text-neutral-200 font-medium">{activeWithdrawal.referenceCode}</span>
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="surface" className="overflow-hidden border border-white/15">
      {/* Thin progress line */}
      <div className="h-1 w-full bg-white/[0.06]" aria-hidden="true">
        <div
          className="h-full bg-[#60a5fa] transition-all duration-300"
          style={{ width: `${(step / 3) * 100}%` }}
        />
      </div>

      <div className="p-5 md:p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-neutral-400">Step {step} of 3</p>
            <h2 className="text-base font-semibold text-white mt-0.5">
              {step === 1 ? 'How much?' : step === 2 ? 'Send to' : 'Check and confirm'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdraw"
            className="p-2 rounded-full text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: HOW MUCH? */}
        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2 px-4 h-14 rounded-2xl bg-white/[0.04] border border-white/15 focus-within:border-white/40">
              <span className="text-xl font-medium text-neutral-400" aria-hidden="true">
                ₹
              </span>
              <input
                type="text"
                inputMode="decimal"
                aria-label="Amount to withdraw in rupees"
                aria-describedby={amountError ? amountErrId : undefined}
                placeholder="Enter amount"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value.replace(/[^\d.]/g, ''))}
                className="w-full bg-transparent text-2xl font-medium text-white placeholder:text-neutral-500 focus:outline-none tabular-nums"
              />
            </div>

            {amountError && (
              <p id={amountErrId} role="alert" className="text-xs text-[#ff453a]">
                {amountError}
              </p>
            )}

            <div className="flex items-center justify-end pt-2">
              <button
                type="button"
                disabled={Boolean(amountError)}
                onClick={() => setStep(2)}
                className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SEND TO */}
        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              {methods.map((m) => {
                const selected = m.id === selectedMethodId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSelectedMethodId(m.id)}
                    className={`w-full min-h-[56px] px-4 py-3 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'border-white/70 bg-white/[0.08] text-white'
                        : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-white/[0.08] flex items-center justify-center shrink-0">
                        {m.type === 'upi' ? (
                          <Smartphone className="w-4 h-4 text-[#60a5fa]" />
                        ) : (
                          <Building2 className="w-4 h-4 text-[#60a5fa]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white">{m.label}</p>
                        <p className="text-xs text-neutral-400 truncate">{m.maskedDetail}</p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 inline-flex items-center gap-1 ${
                        m.verified
                          ? 'bg-[#34c759]/15 text-[#34c759]'
                          : 'bg-[#ffb020]/15 text-[#ffb020]'
                      }`}
                    >
                      {m.verified && <CheckCircle2 className="w-3 h-3" />}
                      {m.verified ? 'Verified' : 'Checking…'}
                    </span>
                  </button>
                );
              })}
            </div>

            {!addingMethod ? (
              <button
                type="button"
                onClick={() => setAddingMethod(true)}
                className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-[#60a5fa] hover:text-white min-h-[44px] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add UPI or bank account
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-[#121314] border border-white/10 flex flex-col gap-3 text-xs">
                <div className="flex items-center gap-2">
                  {(['upi', 'bank'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={newMethodType === t}
                      onClick={() => setNewMethodType(t)}
                      className={`min-h-[36px] px-4 rounded-full border text-xs font-medium cursor-pointer ${
                        newMethodType === t
                          ? 'bg-white text-black border-white font-semibold'
                          : 'bg-white/[0.04] border-white/10 text-neutral-300'
                      }`}
                    >
                      {t === 'upi' ? 'PhonePe / UPI' : 'Bank'}
                    </button>
                  ))}
                </div>

                {newMethodType === 'upi' ? (
                  <label className="flex flex-col gap-1.5 text-neutral-300">
                    PhonePe / UPI ID
                    <input
                      value={newUpi}
                      onChange={(e) => setNewUpi(e.target.value)}
                      placeholder="yourname@ybl"
                      className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {['@ybl', '@ibl', '@axl'].map((suffix) => (
                        <button
                          key={suffix}
                          type="button"
                          onClick={() => {
                            const base = newUpi.split('@')[0] || 'yourname';
                            setNewUpi(`${base}${suffix}`);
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
                        value={newHolder}
                        onChange={(e) => setNewHolder(e.target.value)}
                        placeholder="Demo User"
                        className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-neutral-300">
                      IFSC code
                      <input
                        value={newIfsc}
                        onChange={(e) => setNewIfsc(e.target.value.toUpperCase())}
                        placeholder="HDFC0001234"
                        className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white uppercase"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-neutral-300">
                      Account number
                      <input
                        inputMode="numeric"
                        value={newAcc}
                        onChange={(e) => setNewAcc(e.target.value.replace(/\D/g, ''))}
                        placeholder="000012345678"
                        className="h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-neutral-300">
                      Confirm account number
                      <input
                        inputMode="numeric"
                        value={newAccConfirm}
                        onChange={(e) => setNewAccConfirm(e.target.value.replace(/\D/g, ''))}
                        placeholder="000012345678"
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
                      disabled={newMethodOtpSending || newMethodOtpSent}
                      onClick={handleSendAddMethodOtp}
                      className={`h-10 px-4 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                        newMethodOtpSent
                          ? 'bg-white/[0.06] border border-white/15 text-neutral-300 cursor-default'
                          : 'bg-white hover:bg-neutral-200 text-black cursor-pointer disabled:opacity-50'
                      }`}
                    >
                      {newMethodOtpSending ? 'Sending…' : newMethodOtpSent ? 'Sent OTP' : 'Send OTP'}
                    </button>
                    {newMethodOtpSent && (
                      <>
                        <input
                          inputMode="numeric"
                          maxLength={6}
                          value={newMethodOtp}
                          onChange={(e) => setNewMethodOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="Enter 6-digit OTP"
                          className="h-10 w-44 px-3.5 rounded-xl bg-white/[0.04] border border-white/15 text-sm text-white tracking-[0.25em] tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={newMethodOtpSending}
                          onClick={handleSendAddMethodOtp}
                          className="text-[11.5px] text-neutral-400 hover:text-white cursor-pointer px-1"
                        >
                          Resend
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {addMethodErr && (
                  <p role="alert" className="text-xs text-[#ff453a]">
                    {addMethodErr}
                  </p>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={addMethodBusy}
                    onClick={handleAddInlineMethod}
                    className="min-h-[44px] px-5 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {addMethodBusy ? 'Saving…' : 'Save account'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingMethod(false);
                      setAddMethodErr(null);
                    }}
                    className="min-h-[44px] px-3 text-xs text-neutral-400 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs text-neutral-400 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                disabled={!selectedMethod}
                onClick={() => setStep(3)}
                className="min-h-[44px] px-6 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: CHECK AND CONFIRM */}
        {step === 3 && (
          <div className="flex flex-col gap-4">
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2 text-xs">
              <p className="text-sm text-white">
                You will receive <strong>{formatPaiseInr(amountPaise)}</strong> in{' '}
                <strong>{selectedMethod?.maskedDetail ?? '—'}</strong>
              </p>
              <div className="flex items-center justify-between text-neutral-400">
                <span>Fee</span>
                <span className="text-white font-medium">₹0.00</span>
              </div>
              <div className="flex items-center justify-between text-neutral-400">
                <span>Arrives in</span>
                <span className="text-white font-medium">a few minutes via UPI</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-xs text-neutral-300">
              <span>Email OTP verification ({user?.email ? maskEmail(user.email) : 'your email'})</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={otpSending || otpSent}
                  onClick={handleSendWithdrawOtp}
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
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      aria-describedby={submitErr ? codeErrId : undefined}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      className="h-10 w-48 px-3.5 rounded-xl bg-white/[0.04] border border-white/15 text-sm text-white tracking-[0.25em] tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={otpSending}
                      onClick={handleSendWithdrawOtp}
                      className="text-[11.5px] text-neutral-400 hover:text-white cursor-pointer px-1"
                    >
                      Resend
                    </button>
                  </>
                )}
              </div>
              {otpNotice && <span className="text-[11px] text-[#34c759]">{otpNotice}</span>}
            </div>

            {(submitErr || fullValidationError) && (
              <p id={codeErrId} role="alert" className="text-xs text-[#ff453a]">
                {submitErr ?? fullValidationError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1 min-h-[44px] px-3 text-xs text-neutral-400 hover:text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                disabled={submitting || isOffline || Boolean(fullValidationError)}
                onClick={handleConfirmWithdrawal}
                className="w-full sm:w-auto min-h-[44px] px-6 rounded-full bg-white hover:bg-neutral-200 text-black text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {submitting ? 'Sending…' : 'Confirm withdrawal'}
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
