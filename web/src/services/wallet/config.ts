/**
 * Single configuration source for HomeView Wallet limits, settlement holds,
 * and mode flags. All monetary limits are stored in integer paise (Rs 1 = 100 paise).
 */

export const WALLET_CONFIG = {
  /** Minimum withdrawal: Rs 100 */
  minWithdrawalPaise: 10_000,
  /** Maximum per single withdrawal: Rs 10,000 */
  maxPerWithdrawalPaise: 1_000_000,
  /** Maximum total withdrawals per rolling 24h day: Rs 25,000 */
  maxDailyWithdrawalPaise: 2_500_000,
  /** Cap for a newly added payout method during its first 24 hours: Rs 1,000 */
  newMethodFirst24hCapPaise: 100_000,
  /** New method cooling window: 24 hours */
  newMethodCooldownMs: 24 * 60 * 60 * 1000,
  /** Default settlement hold for new earnings: 24 hours */
  defaultSettlementHoldMs: 24 * 60 * 60 * 1000,
  /** Demo "Fast settlement" hold: 2 minutes */
  fastSettlementHoldMs: 2 * 60 * 1000,
  /** Default withdrawal fee: Rs 0 */
  withdrawalFeePaise: 0,
  /** Maximum concurrent withdrawals in progress */
  maxInProgressWithdrawals: 1,
  /** Demo OTP code in sandbox mode */
  sandboxDemoOtp: '123456',
  /** UPI format check */
  upiRegex: /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$/,
  /** Indian IFSC format check */
  ifscRegex: /^[A-Z]{4}0[A-Z0-9]{6}$/,
} as const;

export type WalletMode = 'sandbox' | 'api';

export function getWalletMode(): WalletMode {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_WALLET_MODE as string | undefined)
      : undefined;
  return raw === 'api' ? 'api' : 'sandbox';
}
