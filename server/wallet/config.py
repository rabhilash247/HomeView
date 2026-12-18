"""Single configuration source for the Python Wallet backend."""

import os
import re

MIN_WITHDRAWAL_PAISE = 10_000          # Rs 100
MAX_PER_WITHDRAWAL_PAISE = 1_000_000   # Rs 10,000
MAX_DAILY_WITHDRAWAL_PAISE = 2_500_000 # Rs 25,000
NEW_METHOD_24H_CAP_PAISE = 100_000     # Rs 1,000
NEW_METHOD_COOLDOWN_SECS = 24 * 3600
DEFAULT_SETTLEMENT_HOLD_SECS = 24 * 3600
WITHDRAWAL_FEE_PAISE = 0
MAX_IN_PROGRESS_WITHDRAWALS = 1
MAX_OTP_ATTEMPTS = 5
OTP_LOCKOUT_SECS = 15 * 60
SANDBOX_DEMO_OTP = "123456"

UPI_RE = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}$")
IFSC_RE = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")


def get_encryption_key() -> bytes:
    raw = os.environ.get("WALLET_ENCRYPTION_KEY", "dev_sandbox_wallet_key_change_in_prod_32b")
    return raw.encode("utf-8")


def get_webhook_secret() -> str:
    return os.environ.get("WALLET_WEBHOOK_SECRET", "dev_sandbox_webhook_secret")


def get_provider_mode() -> str:
    # Real providers are disabled by default
    return os.environ.get("WALLET_PROVIDER_MODE", "sandbox")
