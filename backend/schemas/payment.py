from pydantic import BaseModel, validator
from typing import Optional

ALLOWED_METHODS = {"cod", "credit_card", "upi", "net_banking"}


class PaymentCreateSchema(BaseModel):
    order_id:       int
    payment_method: str

    @validator("payment_method")
    def method_valid(cls, v):
        v = v.strip().lower()
        if v not in ALLOWED_METHODS:
            raise ValueError(
                f"Invalid payment method. Allowed: {', '.join(sorted(ALLOWED_METHODS))}"
            )
        return v


class PaymentRefundSchema(BaseModel):
    reason: Optional[str] = None