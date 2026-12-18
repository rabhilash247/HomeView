"""Comprehensive backend tests for HomeView Wallet (compatible with both pytest and unittest)."""

import hashlib
import hmac
import json
import logging
import os
import tempfile
import threading
import time
import unittest

from server.wallet.crypto import RedactingLogFilter, decrypt_secret, encrypt_secret
from server.wallet.provider import SandboxProvider
from server.wallet.service import WalletBackend, WalletError


class TestWalletBackend(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self.tmp.close()
        self.secret = "test_wh_secret_123"
        self.enc_key = b"test_master_key_32_bytes_long_!!"
        self.backend = WalletBackend(
            db_path=self.tmp.name,
            provider=SandboxProvider(),
            encryption_key=self.enc_key,
            webhook_secret=self.secret,
        )

    def tearDown(self) -> None:
        self.backend._conn.close()
        if os.path.exists(self.tmp.name):
            os.unlink(self.tmp.name)

    def test_concurrent_withdrawals_cannot_overdraw(self) -> None:
        now = time.time()
        self.backend.credit_earning("user-a", 50_000, "topup", "t1", "Money added", "top-1", hold_secs=0, now=now)
        pm = self.backend.add_payout_method(
            "user-a", "upi", "123456", upi_id="test@demo", created_at_override=now - 48 * 3600
        )

        results: list[str] = []
        errors: list[str] = []

        def attempt(key: str) -> None:
            try:
                wd = self.backend.request_withdrawal("user-a", 50_000, pm["id"], "123456", key, now=now)
                results.append(wd["id"])
            except WalletError as e:
                errors.append(str(e))

        t1 = threading.Thread(target=attempt, args=("idem-1",))
        t2 = threading.Thread(target=attempt, args=("idem-2",))
        t1.start()
        t2.start()
        t1.join()
        t2.join()

        self.assertEqual(len(results), 1)
        self.assertEqual(len(errors), 1)
        self.assertEqual(self.backend.get_wallet("user-a")["available_paise"], 0)

    def test_duplicate_idempotency_key_returns_same_withdrawal(self) -> None:
        now = time.time()
        self.backend.credit_earning("user-a", 100_000, "topup", "t1", "Money added", "top-1", hold_secs=0, now=now)
        pm = self.backend.add_payout_method(
            "user-a", "upi", "123456", upi_id="test@demo", created_at_override=now - 48 * 3600
        )

        w1 = self.backend.request_withdrawal("user-a", 20_000, pm["id"], "123456", "same-key", now=now)
        w2 = self.backend.request_withdrawal("user-a", 20_000, pm["id"], "123456", "same-key", now=now)
        self.assertEqual(w1["id"], w2["id"])
        self.assertEqual(self.backend.get_wallet("user-a")["available_paise"], 80_000)

    def test_webhook_signature_verification_and_single_processing(self) -> None:
        now = time.time()
        self.backend.credit_earning("user-a", 50_000, "topup", "t1", "Money added", "top-1", hold_secs=0, now=now)
        pm = self.backend.add_payout_method(
            "user-a", "upi", "123456", upi_id="test@demo", created_at_override=now - 48 * 3600
        )
        wd = self.backend.request_withdrawal("user-a", 30_000, pm["id"], "123456", "k-wh", now=now)
        self.assertEqual(self.backend.get_wallet("user-a")["available_paise"], 20_000)

        body = json.dumps({"event_id": "evt_1", "withdrawal_id": wd["id"], "status": "failed"}).encode("utf-8")

        # Bad signature rejected
        with self.assertRaises(WalletError):
            self.backend.process_payout_webhook(body, "deadbeef")

        # Valid signature reverses funds once
        sig = hmac.new(self.secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
        r1 = self.backend.process_payout_webhook(body, sig)
        self.assertEqual(r1["duplicate"], False)
        self.assertEqual(self.backend.get_wallet("user-a")["available_paise"], 50_000)

        # Replay processed once only (no double refund)
        r2 = self.backend.process_payout_webhook(body, sig)
        self.assertEqual(r2["duplicate"], True)
        self.assertEqual(self.backend.get_wallet("user-a")["available_paise"], 50_000)

    def test_encryption_roundtrip_and_log_redaction(self) -> None:
        raw_upi = "secretuser@okhdfc"
        token = encrypt_secret(raw_upi, self.enc_key)
        self.assertNotIn(raw_upi, token)
        self.assertEqual(decrypt_secret(token, self.enc_key), raw_upi)

        # Add method & ensure response never leaks raw UPI
        pm = self.backend.add_payout_method("user-a", "upi", "123456", upi_id=raw_upi)
        self.assertNotIn(raw_upi, json.dumps(pm))
        self.assertEqual(pm["maskedDetail"], "se***@okhdfc")

        # Redacting filter strips raw UPI & bank numbers from logs
        rec = logging.LogRecord("test", logging.INFO, "", 1, f"payout to {raw_upi} acc 123456789012", (), None)
        RedactingLogFilter().filter(rec)
        self.assertNotIn(raw_upi, rec.msg)
        self.assertNotIn("123456789012", rec.msg)

    def test_otp_lockout_after_five_failures(self) -> None:
        for _ in range(4):
            with self.assertRaises(WalletError) as ctx:
                self.backend.add_payout_method("user-lock", "upi", "000000", upi_id="test@demo")
            self.assertEqual(ctx.exception.status_code, 400)

        with self.assertRaises(WalletError) as ctx:
            self.backend.add_payout_method("user-lock", "upi", "000000", upi_id="test@demo")
        self.assertEqual(ctx.exception.status_code, 429)

        # Even correct OTP is blocked during lockout
        with self.assertRaises(WalletError) as ctx:
            self.backend.add_payout_method("user-lock", "upi", "123456", upi_id="test@demo")
        self.assertEqual(ctx.exception.status_code, 429)

    def test_row_level_isolation_between_users(self) -> None:
        now = time.time()
        self.backend.credit_earning("user-a", 50_000, "topup", "t1", "Money added", "top-a", hold_secs=0, now=now)
        pm_a = self.backend.add_payout_method(
            "user-a", "upi", "123456", upi_id="alpha@demo", created_at_override=now - 48 * 3600
        )
        wd_a = self.backend.request_withdrawal("user-a", 15_000, pm_a["id"], "123456", "k-a", now=now)

        # User B cannot see User A's methods or withdrawals
        self.assertEqual(self.backend.list_payout_methods("user-b"), [])
        with self.assertRaises(WalletError) as ctx:
            self.backend.get_withdrawal("user-b", wd_a["id"])
        self.assertEqual(ctx.exception.status_code, 404)

    def test_scheduler_settlement_and_reconciliation(self) -> None:
        t0 = 1_700_000_000.0
        self.backend.credit_earning(
            "user-a", 12_500, "earn_neighbour", "sh-1", "Earned from Rehan", "sh-1", hold_secs=3600, now=t0
        )
        w_before = self.backend.get_wallet("user-a")
        self.assertEqual(w_before["pending_paise"], 12_500)
        self.assertEqual(w_before["available_paise"], 0)

        moved = self.backend.settle_mature_pending(now=t0 + 3601)
        self.assertEqual(moved, 1)
        w_after = self.backend.get_wallet("user-a")
        self.assertEqual(w_after["pending_paise"], 0)
        self.assertEqual(w_after["available_paise"], 12_500)

        report = self.backend.reconcile_all_accounts()
        self.assertTrue(all(r["matches"] for r in report))


if __name__ == "__main__":
    unittest.main()
