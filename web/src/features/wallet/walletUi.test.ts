import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { LocalSandboxWalletService } from '../../services/wallet/localSandboxWalletService';

const WALLET_UI_DIR = path.resolve(process.cwd(), 'web/src/features/wallet');
const UI_FILES = ['WalletPage.tsx', 'WithdrawFlowCard.tsx', 'PayoutMethodsCard.tsx', 'TransactionsCard.tsx'];

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

test('no purple colors (hue 255-310 with saturation > 20%) or purple classes in Wallet UI', () => {
  for (const file of UI_FILES) {
    const content = fs.readFileSync(path.join(WALLET_UI_DIR, file), 'utf-8');
    assert.doesNotMatch(content, /\b(purple|violet|indigo|fuchsia|accent="purple")\b/i, `Found purple class in ${file}`);

    const hexes = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
    for (const hex of hexes) {
      const { h, s } = hexToHsl(hex);
      const isPurple = h >= 255 && h <= 310 && s > 20;
      assert.equal(isPurple, false, `Purple hex ${hex} (hue=${h.toFixed(1)}, sat=${s.toFixed(1)}%) found in ${file}`);
    }
  }
});

test('no dialog role or modal Dialog component on Wallet page', () => {
  for (const file of UI_FILES) {
    const content = fs.readFileSync(path.join(WALLET_UI_DIR, file), 'utf-8');
    assert.doesNotMatch(content, /role=["']dialog["']/i, `Found dialog role in ${file}`);
    assert.doesNotMatch(content, /<Dialog\b/, `Found Dialog component in ${file}`);
  }
});

test('sandbox service masks payout details and never exposes raw UPI or bank numbers', async () => {
  const svc = new LocalSandboxWalletService();
  const added = await svc.addPayoutMethod({
    type: 'upi',
    upiId: 'secretperson@demo',
    otpCode: '123456',
  });
  assert.equal(added.maskedDetail, 'se***@demo');
  assert.equal(JSON.stringify(added).includes('secretperson'), false);

  const bank = await svc.addPayoutMethod({
    type: 'bank',
    holderName: 'Demo User',
    accountNumber: '123456784821',
    confirmAccountNumber: '123456784821',
    ifsc: 'HDFC0001234',
    otpCode: '123456',
  });
  assert.equal(bank.maskedDetail, 'HDFC ••• 4821');
  assert.equal(JSON.stringify(bank).includes('123456784821'), false);
});
