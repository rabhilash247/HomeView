"""PayoutProvider interface, SandboxProvider (default), and disabled real provider stub."""

from abc import ABC, abstractmethod
import hashlib
import hmac
import uuid


class PayoutProvider(ABC):
    @abstractmethod
    def create_payout(self, withdrawal_id: str, amount_paise: int, destination_masked: str, idempotency_key: str) -> dict:
        ...

    @abstractmethod
    def get_status(self, provider_ref: str) -> str:
        ...

    @abstractmethod
    def verify_webhook(self, raw_body: bytes, signature_hex: str, secret: str) -> bool:
        ...


class SandboxProvider(PayoutProvider):
    """Demo payout provider. Moves zero real money."""

    def __init__(self, should_fail: bool = False):
        self.should_fail = should_fail
        self._statuses: dict[str, str] = {}

    def create_payout(self, withdrawal_id: str, amount_paise: int, destination_masked: str, idempotency_key: str) -> dict:
        ref = f"sbx_po_{uuid.uuid4().hex[:10]}"
        if self.should_fail:
            self._statuses[ref] = "failed"
            return {"provider_ref": ref, "status": "failed", "reason": "Demo bank declined transfer"}
        self._statuses[ref] = "processing"
        return {"provider_ref": ref, "status": "processing"}

    def get_status(self, provider_ref: str) -> str:
        return self._statuses.get(provider_ref, "processing")

    def verify_webhook(self, raw_body: bytes, signature_hex: str, secret: str) -> bool:
        expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature_hex.strip().lower())


class DisabledRealPayoutProvider(PayoutProvider):
    """Placeholder stub for a licensed payment partner — disabled by default."""

    def create_payout(self, *args, **kwargs) -> dict:
        raise RuntimeError("Real payout providers are disabled by default. Configure a licensed partner first.")

    def get_status(self, *args, **kwargs) -> str:
        raise RuntimeError("Real payout providers are disabled by default.")

    def verify_webhook(self, *args, **kwargs) -> bool:
        return False
