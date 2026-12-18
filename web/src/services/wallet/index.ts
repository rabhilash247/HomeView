import { getWalletMode } from './config';
import { ApiWalletService } from './apiWalletService';
import { LocalSandboxWalletService } from './localSandboxWalletService';
import type { WalletService } from './walletService';

let singleton: WalletService | null = null;

export function getWalletService(): WalletService {
  if (!singleton) {
    singleton =
      getWalletMode() === 'api'
        ? new ApiWalletService()
        : new LocalSandboxWalletService();
  }
  return singleton;
}

export * from './config';
export * from './types';
export * from './ledger';
export * from './walletService';
