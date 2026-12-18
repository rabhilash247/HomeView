"""Transactional Wallet Backend with double-entry ledger, row locking, OTP lockout, and reconciliation."""

from __future__ import annotations

import csv
import io
import json
import logging
import sqlite3
import threading
import time
import uuid
from typing import Any

from . import config
from .crypto import RedactingLogFilter, decrypt_secret, encrypt_secret, mask_bank, mask_upi
from .provider import PayoutProvider, SandboxProvider

logger = logging.getLogger("homeview.wallet")
logger.addFilter(RedactingLogFilter())


class WalletError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


class WalletBackend:
    """
    SQLite WAL transactional wallet backend (mirrors the Supabase Postgres schema 1:1).
    Uses a process-level mutex + BEGIN IMMEDIATE transactions so concurrent withdrawals
    can never overdraw an account.
    """

    def __init__(
        self,
        db_path: str = ":memory:",
        provider: PayoutProvider | None = None,
        encryption_key: bytes | None = None,
        webhook_secret: str | None = None,
    ):
        self.db_path = db_path
        self.provider = provider or SandboxProvider()
        self.encryption_key = encryption_key or config.get_encryption_key()
        self.webhook_secret = webhook_secret or config.get_webhook_secret()
        self._lock = threading.RLock()
        self._conn = sqlite3.connect(db_path, check_same_thread=False, isolation_level=None)
        self._conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                PRAGMA foreign_keys = ON;
                CREATE TABLE IF NOT EXISTS wallet_accounts (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL UNIQUE,
                    available_paise INTEGER NOT NULL DEFAULT 0 CHECK (available_paise >= 0),
                    pending_paise INTEGER NOT NULL DEFAULT 0 CHECK (pending_paise >= 0),
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS ledger_entries (
                    id TEXT PRIMARY KEY,
                    account_id TEXT NOT NULL REFERENCES wallet_accounts(id),
                    direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
                    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                    kind TEXT NOT NULL,
                    ref_type TEXT NOT NULL,
                    ref_id TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at REAL NOT NULL,
                    available_at REAL NOT NULL,
                    note TEXT NOT NULL,
                    idempotency_key TEXT NOT NULL UNIQUE
                );
                CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_source
                    ON ledger_entries (account_id, kind, ref_id);
                CREATE TABLE IF NOT EXISTS payout_methods (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    method_type TEXT NOT NULL CHECK (method_type IN ('upi', 'bank')),
                    label TEXT NOT NULL,
                    masked_detail TEXT NOT NULL,
                    encrypted_secret TEXT NOT NULL,
                    verified INTEGER NOT NULL DEFAULT 1,
                    created_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS withdrawals (
                    id TEXT PRIMARY KEY,
                    account_id TEXT NOT NULL REFERENCES wallet_accounts(id),
                    user_id TEXT NOT NULL,
                    payout_method_id TEXT NOT NULL,
                    method_masked TEXT NOT NULL,
                    amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
                    fee_paise INTEGER NOT NULL DEFAULT 0,
                    status TEXT NOT NULL CHECK (status IN ('requested', 'processing', 'sent', 'failed', 'on_hold')),
                    provider_ref TEXT,
                    idempotency_key TEXT NOT NULL UNIQUE,
                    created_at REAL NOT NULL,
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS processed_webhooks (
                    event_id TEXT PRIMARY KEY,
                    processed_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS otp_attempts (
                    user_id TEXT PRIMARY KEY,
                    failed_count INTEGER NOT NULL DEFAULT 0,
                    locked_until REAL NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS audit_log (
                    id TEXT PRIMARY KEY,
                    user_id TEXT NOT NULL,
                    action TEXT NOT NULL,
                    detail TEXT NOT NULL,
                    created_at REAL NOT NULL
                );
                """
            )

    def _ensure_account(self, user_id: str, now: float) -> str:
        row = self._conn.execute(
            "SELECT id FROM wallet_accounts WHERE user_id = ?", (user_id,)
        ).fetchone()
        if row:
            return str(row["id"])
        acc_id = f"acc_{uuid.uuid4().hex[:12]}"
        self._conn.execute(
            "INSERT INTO wallet_accounts (id, user_id, available_paise, pending_paise, created_at, updated_at) VALUES (?, ?, 0, 0, ?, ?)",
            (acc_id, user_id, now, now),
        )
        return acc_id

    def _audit(self, user_id: str, action: str, detail: str, now: float) -> None:
        self._conn.execute(
            "INSERT INTO audit_log (id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)",
            (f"aud_{uuid.uuid4().hex[:12]}", user_id, action, detail, now),
        )
        logger.info("wallet_audit user=%s action=%s detail=%s", user_id, action, detail)

    def _verify_otp_or_lockout(self, user_id: str, otp_code: str, now: float) -> None:
        row = self._conn.execute(
            "SELECT failed_count, locked_until FROM otp_attempts WHERE user_id = ?", (user_id,)
        ).fetchone()
        if row and float(row["locked_until"]) > now:
            raise WalletError("Too many wrong codes. Please wait 15 minutes and try again.", 429)

        if otp_code.strip() != config.SANDBOX_DEMO_OTP:
            next_count = (int(row["failed_count"]) if row else 0) + 1
            locked_until = now + config.OTP_LOCKOUT_SECS if next_count >= config.MAX_OTP_ATTEMPTS else 0.0
            self._conn.execute(
                """
                INSERT INTO otp_attempts (user_id, failed_count, locked_until) VALUES (?, ?, ?)
                ON CONFLICT(user_id) DO UPDATE SET failed_count = excluded.failed_count, locked_until = excluded.locked_until
                """,
                (user_id, next_count, locked_until),
            )
            if locked_until > 0:
                raise WalletError("Too many wrong codes. Account locked for 15 minutes.", 429)
            raise WalletError("Incorrect 6-digit code.", 400)

        self._conn.execute(
            "INSERT INTO otp_attempts (user_id, failed_count, locked_until) VALUES (?, 0, 0) ON CONFLICT(user_id) DO UPDATE SET failed_count = 0, locked_until = 0",
            (user_id,),
        )

    def credit_earning(
        self,
        user_id: str,
        amount_paise: int,
        kind: str,
        ref_id: str,
        note: str,
        idempotency_key: str,
        hold_secs: float = config.DEFAULT_SETTLEMENT_HOLD_SECS,
        now: float | None = None,
    ) -> dict[str, Any]:
        ts = now if now is not None else time.time()
        if not isinstance(amount_paise, int) or amount_paise <= 0:
            raise WalletError("Amount must be a positive integer in paise.")
        with self._lock:
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                acc_id = self._ensure_account(user_id, ts)
                existing = self._conn.execute(
                    "SELECT * FROM ledger_entries WHERE idempotency_key = ? OR (account_id = ? AND kind = ? AND ref_id = ?)",
                    (idempotency_key, acc_id, kind, ref_id),
                ).fetchone()
                if existing:
                    self._conn.execute("COMMIT")
                    return dict(existing)

                is_pending = hold_secs > 0
                status = "pending" if is_pending else "ready"
                avail_at = ts + max(0.0, hold_secs)
                entry_id = f"ent_{uuid.uuid4().hex[:12]}"
                self._conn.execute(
                    """
                    INSERT INTO ledger_entries
                    (id, account_id, direction, amount_paise, kind, ref_type, ref_id, status, created_at, available_at, note, idempotency_key)
                    VALUES (?, ?, 'credit', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (entry_id, acc_id, amount_paise, kind, kind, ref_id, status, ts, avail_at, note, idempotency_key),
                )
                col = "pending_paise" if is_pending else "available_paise"
                self._conn.execute(
                    f"UPDATE wallet_accounts SET {col} = {col} + ?, updated_at = ? WHERE id = ?",
                    (amount_paise, ts, acc_id),
                )
                self._audit(user_id, f"credit_{kind}", f"amount_paise={amount_paise}", ts)
                self._conn.execute("COMMIT")
                return {"id": entry_id, "amount_paise": amount_paise, "status": status}
            except Exception:
                self._conn.execute("ROLLBACK")
                raise

    def get_wallet(self, user_id: str) -> dict[str, Any]:
        with self._lock:
            ts = time.time()
            acc_id = self._ensure_account(user_id, ts)
            row = self._conn.execute(
                "SELECT id, user_id, available_paise, pending_paise FROM wallet_accounts WHERE id = ?",
                (acc_id,),
            ).fetchone()
            return dict(row)

    def add_payout_method(
        self,
        user_id: str,
        method_type: str,
        otp_code: str,
        upi_id: str | None = None,
        account_number: str | None = None,
        ifsc: str | None = None,
        created_at_override: float | None = None,
    ) -> dict[str, Any]:
        ts = created_at_override if created_at_override is not None else time.time()
        with self._lock:
            self._verify_otp_or_lockout(user_id, otp_code, time.time())
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                if method_type == "upi":
                    if not upi_id or not config.UPI_RE.match(upi_id.strip()):
                        raise WalletError("Invalid UPI format.")
                    label = "UPI"
                    masked = mask_upi(upi_id)
                    encrypted = encrypt_secret(upi_id.strip(), self.encryption_key)
                elif method_type == "bank":
                    if not ifsc or not config.IFSC_RE.match(ifsc.strip().upper()):
                        raise WalletError("Invalid IFSC code.")
                    if not account_number or not account_number.isdigit() or not (9 <= len(account_number) <= 18):
                        raise WalletError("Invalid bank account number.")
                    label = f"{ifsc.strip().upper()[:4]} Bank"
                    masked = mask_bank(ifsc, account_number)
                    encrypted = encrypt_secret(f"{ifsc.strip().upper()}:{account_number}", self.encryption_key)
                else:
                    raise WalletError("Unsupported method type.")

                pm_id = f"pm_{uuid.uuid4().hex[:12]}"
                self._conn.execute(
                    """
                    INSERT INTO payout_methods (id, user_id, method_type, label, masked_detail, encrypted_secret, verified, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, 1, ?)
                    """,
                    (pm_id, user_id, method_type, label, masked, encrypted, ts),
                )
                self._audit(user_id, "add_payout_method", f"masked={masked}", ts)
                self._conn.execute("COMMIT")
                return {"id": pm_id, "type": method_type, "label": label, "maskedDetail": masked, "verified": True}
            except Exception:
                self._conn.execute("ROLLBACK")
                raise

    def list_payout_methods(self, user_id: str) -> list[dict[str, Any]]:
        with self._lock:
            rows = self._conn.execute(
                "SELECT id, method_type as type, label, masked_detail as maskedDetail, verified, created_at FROM payout_methods WHERE user_id = ?",
                (user_id,),
            ).fetchall()
            # Strictly never return encrypted_secret or plaintext
            return [dict(r) for r in rows]

    def get_decrypted_payout_secret(self, user_id: str, method_id: str) -> str:
        """Internal server-only helper for verified provider dispatch."""
        with self._lock:
            row = self._conn.execute(
                "SELECT encrypted_secret FROM payout_methods WHERE id = ? AND user_id = ?",
                (method_id, user_id),
            ).fetchone()
            if not row:
                raise WalletError("Account not found.", 404)
            return decrypt_secret(str(row["encrypted_secret"]), self.encryption_key)

    def request_withdrawal(
        self,
        user_id: str,
        amount_paise: int,
        payout_method_id: str,
        otp_code: str,
        idempotency_key: str,
        now: float | None = None,
    ) -> dict[str, Any]:
        ts = now if now is not None else time.time()
        if not isinstance(amount_paise, int) or amount_paise <= 0:
            raise WalletError("Withdrawal amount must be a positive integer in paise.")

        with self._lock:
            existing_pre = self._conn.execute(
                "SELECT * FROM withdrawals WHERE idempotency_key = ? AND user_id = ?",
                (idempotency_key, user_id),
            ).fetchone()
            if existing_pre:
                return dict(existing_pre)
            self._verify_otp_or_lockout(user_id, otp_code, ts)

            self._conn.execute("BEGIN IMMEDIATE")
            try:
                # 1. Idempotency replay
                existing = self._conn.execute(
                    "SELECT * FROM withdrawals WHERE idempotency_key = ? AND user_id = ?",
                    (idempotency_key, user_id),
                ).fetchone()
                if existing:
                    self._conn.execute("COMMIT")
                    return dict(existing)

                # 2. Lock account & check limits
                acc_id = self._ensure_account(user_id, ts)
                acc = self._conn.execute(
                    "SELECT available_paise FROM wallet_accounts WHERE id = ?", (acc_id,)
                ).fetchone()
                available = int(acc["available_paise"])

                if amount_paise < config.MIN_WITHDRAWAL_PAISE:
                    raise WalletError("The least you can withdraw is Rs 100.")
                if amount_paise > config.MAX_PER_WITHDRAWAL_PAISE:
                    raise WalletError("The most you can withdraw at once is Rs 10,000.")
                if amount_paise > available:
                    raise WalletError(f"The most you can withdraw is Rs {available / 100:.2f}.")

                in_flight = self._conn.execute(
                    "SELECT COUNT(*) as c FROM withdrawals WHERE user_id = ? AND status IN ('requested', 'processing')",
                    (user_id,),
                ).fetchone()["c"]
                if int(in_flight) >= config.MAX_IN_PROGRESS_WITHDRAWALS:
                    raise WalletError("One withdrawal is already in progress.")

                pm = self._conn.execute(
                    "SELECT * FROM payout_methods WHERE id = ? AND user_id = ?",
                    (payout_method_id, user_id),
                ).fetchone()
                if not pm:
                    raise WalletError("Selected account not found.", 404)

                # New-method 24h cap (Rs 1,000)
                if ts - float(pm["created_at"]) < config.NEW_METHOD_COOLDOWN_SECS:
                    if amount_paise > config.NEW_METHOD_24H_CAP_PAISE:
                        raise WalletError("New accounts can withdraw up to Rs 1,000 in the first 24 hours.")

                # Daily cap (Rs 25,000)
                used_24h = self._conn.execute(
                    "SELECT COALESCE(SUM(amount_paise), 0) as s FROM withdrawals WHERE user_id = ? AND status != 'failed' AND created_at >= ?",
                    (user_id, ts - 86400),
                ).fetchone()["s"]
                if int(used_24h) + amount_paise > config.MAX_DAILY_WITHDRAWAL_PAISE:
                    raise WalletError("Daily withdrawal limit of Rs 25,000 reached.")

                # 4. Debit available balance atomically + insert ledger debit + withdrawal row
                wd_id = f"wd_{uuid.uuid4().hex[:12]}"
                self._conn.execute(
                    "UPDATE wallet_accounts SET available_paise = available_paise - ?, updated_at = ? WHERE id = ?",
                    (amount_paise, ts, acc_id),
                )
                self._conn.execute(
                    """
                    INSERT INTO ledger_entries
                    (id, account_id, direction, amount_paise, kind, ref_type, ref_id, status, created_at, available_at, note, idempotency_key)
                    VALUES (?, ?, 'debit', ?, 'withdrawal', 'withdrawal', ?, 'processing', ?, ?, ?, ?)
                    """,
                    (
                        f"ent_{uuid.uuid4().hex[:12]}",
                        acc_id,
                        amount_paise,
                        wd_id,
                        ts,
                        ts,
                        f"Withdrawn to {pm['masked_detail']}",
                        f"debit_{idempotency_key}",
                    ),
                )

                provider_res = self.provider.create_payout(
                    wd_id, amount_paise, str(pm["masked_detail"]), idempotency_key
                )
                status = provider_res["status"]
                provider_ref = provider_res["provider_ref"]

                self._conn.execute(
                    """
                    INSERT INTO withdrawals
                    (id, account_id, user_id, payout_method_id, method_masked, amount_paise, fee_paise, status, provider_ref, idempotency_key, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        wd_id,
                        acc_id,
                        user_id,
                        payout_method_id,
                        pm["masked_detail"],
                        amount_paise,
                        config.WITHDRAWAL_FEE_PAISE,
                        status,
                        provider_ref,
                        idempotency_key,
                        ts,
                        ts,
                    ),
                )

                # Automatic reversal on immediate provider failure
                if status == "failed":
                    self._reverse_withdrawal_locked(wd_id, acc_id, user_id, amount_paise, str(pm["masked_detail"]), ts)

                self._audit(user_id, "withdrawal_requested", f"wd={wd_id} status={status} amount={amount_paise}", ts)
                self._conn.execute("COMMIT")

                row = self._conn.execute("SELECT * FROM withdrawals WHERE id = ?", (wd_id,)).fetchone()
                return dict(row)
            except Exception:
                self._conn.execute("ROLLBACK")
                raise

    def _reverse_withdrawal_locked(
        self, wd_id: str, acc_id: str, user_id: str, amount_paise: int, masked: str, ts: float
    ) -> None:
        self._conn.execute(
            "UPDATE ledger_entries SET status = 'failed' WHERE ref_id = ? AND kind = 'withdrawal'",
            (wd_id,),
        )
        self._conn.execute(
            """
            INSERT OR IGNORE INTO ledger_entries
            (id, account_id, direction, amount_paise, kind, ref_type, ref_id, status, created_at, available_at, note, idempotency_key)
            VALUES (?, ?, 'credit', ?, 'withdrawal_reversal', 'withdrawal', ?, 'returned', ?, ?, ?, ?)
            """,
            (
                f"ent_{uuid.uuid4().hex[:12]}",
                acc_id,
                amount_paise,
                wd_id,
                ts,
                ts,
                f"Returned from failed withdrawal to {masked}",
                f"reversal_{wd_id}",
            ),
        )
        self._conn.execute(
            "UPDATE wallet_accounts SET available_paise = available_paise + ?, updated_at = ? WHERE id = ?",
            (amount_paise, ts, acc_id),
        )
        self._audit(user_id, "withdrawal_reversed", f"wd={wd_id} amount={amount_paise}", ts)

    def process_payout_webhook(self, raw_body: bytes, signature_hex: str) -> dict[str, Any]:
        if not self.provider.verify_webhook(raw_body, signature_hex, self.webhook_secret):
            raise WalletError("Invalid webhook signature.", 401)
        payload = json.loads(raw_body.decode("utf-8"))
        event_id = str(payload["event_id"])
        wd_id = str(payload["withdrawal_id"])
        new_status = str(payload["status"])
        ts = time.time()

        with self._lock:
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                already = self._conn.execute(
                    "SELECT event_id FROM processed_webhooks WHERE event_id = ?", (event_id,)
                ).fetchone()
                if already:
                    self._conn.execute("COMMIT")
                    return {"ok": True, "duplicate": True}

                self._conn.execute(
                    "INSERT INTO processed_webhooks (event_id, processed_at) VALUES (?, ?)",
                    (event_id, ts),
                )
                wd = self._conn.execute("SELECT * FROM withdrawals WHERE id = ?", (wd_id,)).fetchone()
                if not wd:
                    raise WalletError("Withdrawal not found.", 404)

                self._conn.execute(
                    "UPDATE withdrawals SET status = ?, updated_at = ? WHERE id = ?",
                    (new_status, ts, wd_id),
                )
                if new_status == "sent":
                    self._conn.execute(
                        "UPDATE ledger_entries SET status = 'sent' WHERE ref_id = ? AND kind = 'withdrawal'",
                        (wd_id,),
                    )
                elif new_status == "failed" and wd["status"] != "failed":
                    self._reverse_withdrawal_locked(
                        wd_id,
                        str(wd["account_id"]),
                        str(wd["user_id"]),
                        int(wd["amount_paise"]),
                        str(wd["method_masked"]),
                        ts,
                    )
                self._conn.execute("COMMIT")
                return {"ok": True, "duplicate": False, "status": new_status}
            except Exception:
                self._conn.execute("ROLLBACK")
                raise

    def get_withdrawal(self, user_id: str, withdrawal_id: str) -> dict[str, Any]:
        with self._lock:
            row = self._conn.execute(
                "SELECT * FROM withdrawals WHERE id = ? AND user_id = ?",
                (withdrawal_id, user_id),
            ).fetchone()
            if not row:
                raise WalletError("Withdrawal not found.", 404)
            return dict(row)

    def settle_mature_pending(self, now: float | None = None) -> int:
        """Scheduler job: moves pending earnings whose available_at <= now to available."""
        ts = now if now is not None else time.time()
        with self._lock:
            self._conn.execute("BEGIN IMMEDIATE")
            try:
                rows = self._conn.execute(
                    "SELECT id, account_id, amount_paise FROM ledger_entries WHERE status = 'pending' AND available_at <= ?",
                    (ts,),
                ).fetchall()
                for r in rows:
                    self._conn.execute(
                        "UPDATE ledger_entries SET status = 'ready' WHERE id = ?", (r["id"],)
                    )
                    self._conn.execute(
                        "UPDATE wallet_accounts SET pending_paise = pending_paise - ?, available_paise = available_paise + ?, updated_at = ? WHERE id = ?",
                        (int(r["amount_paise"]), int(r["amount_paise"]), ts, r["account_id"]),
                    )
                self._conn.execute("COMMIT")
                return len(rows)
            except Exception:
                self._conn.execute("ROLLBACK")
                raise

    def reconcile_all_accounts(self) -> list[dict[str, Any]]:
        """Daily reconciliation job: verifies every account's stored balances match its ledger entries."""
        with self._lock:
            accounts = self._conn.execute("SELECT * FROM wallet_accounts").fetchall()
            report: list[dict[str, Any]] = []
            for acc in accounts:
                entries = self._conn.execute(
                    "SELECT direction, amount_paise, status FROM ledger_entries WHERE account_id = ?",
                    (acc["id"],),
                ).fetchall()
                comp_avail = 0
                comp_pend = 0
                for e in entries:
                    amt = int(e["amount_paise"])
                    if e["direction"] == "credit":
                        if e["status"] == "pending":
                            comp_pend += amt
                        elif e["status"] != "failed":
                            comp_avail += amt
                    else:
                        if e["status"] != "failed":
                            comp_avail -= amt
                matched = (
                    comp_avail == int(acc["available_paise"])
                    and comp_pend == int(acc["pending_paise"])
                )
                report.append(
                    {
                        "account_id": acc["id"],
                        "matches": matched,
                        "computed_available": comp_avail,
                        "stored_available": int(acc["available_paise"]),
                        "computed_pending": comp_pend,
                        "stored_pending": int(acc["pending_paise"]),
                    }
                )
            return report

    def export_csv(self, user_id: str) -> str:
        with self._lock:
            acc = self.get_wallet(user_id)
            rows = self._conn.execute(
                "SELECT created_at, id, kind, note, direction, amount_paise, status FROM ledger_entries WHERE account_id = ? ORDER BY created_at DESC",
                (acc["id"],),
            ).fetchall()
            buf = io.StringIO()
            writer = csv.writer(buf)
            writer.writerow(["Date", "Reference", "Type", "Description", "Direction", "Amount (INR)", "Status"])
            for r in rows:
                writer.writerow(
                    [r["created_at"], r["id"], r["kind"], r["note"], r["direction"], f"{int(r['amount_paise'])/100:.2f}", r["status"]]
                )
            return buf.getvalue()
