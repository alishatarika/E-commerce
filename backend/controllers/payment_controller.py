from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user, get_current_user
from services import payment_service
from schemas.payment import PaymentCreateSchema

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/", status_code=201)
def pay_for_order(
    data: PaymentCreateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    payment = payment_service.make_payment(db, data, current_user.id)
    return {"message": "Payment successful", "payment": payment.to_dict()}


@router.get("/order/{order_id}")
def get_payment_for_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    payment = payment_service.get_payment_by_order(db, order_id, current_user.id)
    return payment.to_dict()


# ── Admin ─────────────────────────────────────────────────────────────────────
@router.get("/admin/all")
def get_all_payments(db: Session = Depends(get_db), admin=Depends(get_current_user)):
    payments = payment_service.get_all_payments(db)
    return {"payments": [p.to_dict() for p in payments]}


@router.post("/admin/{payment_id}/refund")
def refund(payment_id: int, db: Session = Depends(get_db), admin=Depends(get_current_user)):
    return payment_service.refund_payment(db, payment_id)
