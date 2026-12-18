"""Authenticated encryption for payout details and log redaction filter."""

import base64
import hashlib
import hmac
import logging
import os
import re


def _derive_keys(master_key: bytes) -> tuple[bytes, bytes]:
    enc_key = hashlib.sha256(b"hv-wallet-enc:" + master_key).digest()
    mac_key = hashlib.sha256(b"hv-wallet-mac:" + master_key).digest()
    return enc_key, mac_key


def _keystream(enc_key: bytes, nonce: bytes, length: int) -> bytes:
    out = bytearray()
    counter = 0
    while len(out) < length:
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        out.extend(block)
        counter += 1
    return bytes(out[:length])


def encrypt_secret(plaintext: str, master_key: bytes) -> str:
    """Encrypt sensitive payout detail (UPI / bank account) with authenticated stream cipher."""
    enc_key, mac_key = _derive_keys(master_key)
    nonce = os.urandom(16)
    pt_bytes = plaintext.encode("utf-8")
    stream = _keystream(enc_key, nonce, len(pt_bytes))
    ciphertext = bytes(a ^ b for a, b in zip(pt_bytes, stream))
    tag = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
    return base64.urlsafe_b64encode(nonce + tag + ciphertext).decode("ascii")


def decrypt_secret(token: str, master_key: bytes) -> str:
    """Verify MAC and decrypt a stored payout detail."""
    raw = base64.urlsafe_b64decode(token.encode("ascii"))
    if len(raw) < 48:
        raise ValueError("Invalid encrypted payload")
    nonce, tag, ciphertext = raw[:16], raw[16:48], raw[48:]
    enc_key, mac_key = _derive_keys(master_key)
    expected = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
    if not hmac.compare_digest(tag, expected):
        raise ValueError("Encrypted payload failed authentication")
    stream = _keystream(enc_key, nonce, len(ciphertext))
    pt_bytes = bytes(a ^ b for a, b in zip(ciphertext, stream))
    return pt_bytes.decode("utf-8")


def mask_upi(upi: str) -> str:
    name, _, bank = upi.strip().partition("@")
    return f"{name[:2]}***@{bank or 'upi'}"


def mask_bank(ifsc: str, account_number: str) -> str:
    digits = re.sub(r"\D", "", account_number)
    last4 = digits[-4:] if len(digits) >= 4 else "••••"
    return f"{ifsc.strip().upper()[:4] or 'BANK'} ••• {last4}"


_UPI_LOG_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,32}\b")
_ACC_LOG_RE = re.compile(r"\b\d{9,18}\b")


class RedactingLogFilter(logging.Filter):
    """Strips raw UPI IDs and bank account numbers from all log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        msg = _UPI_LOG_RE.sub("[REDACTED_UPI]", msg)
        msg = _ACC_LOG_RE.sub("[REDACTED_ACCOUNT]", msg)
        record.msg = msg
        record.args = ()
        return True
