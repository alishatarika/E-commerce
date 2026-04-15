from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime
from models.payment      import Payment
from models.orderHistory import OrderHistory
from schemas.payment      import PaymentCreateSchema


def make_payment(db: Session, data: PaymentCreateSchema, user_id: int) -> Payment:
    try:
        order = db.query(OrderHistory).filter(
            OrderHistory.id      == data.order_id,
            OrderHistory.user_id == user_id,
            OrderHistory.deleted_at.is_(None),
        ).first()
        if not order:
            raise HTTPException(status_code=404, detail="Order not found")

        if order.order_status == "cancelled":
            raise HTTPException(status_code=400, detail="Cannot pay for a cancelled order")
        if db.query(Payment).filter(
            Payment.order_id       == data.order_id,
            Payment.payment_status == "completed",
        ).first():
            raise HTTPException(status_code=400, detail="This order is already paid")

        payment = Payment(
            order_id       = data.order_id,
            payment_method = data.payment_method,
            amount         = order.amount,
            payment_status = "completed",
        )
        db.add(payment)
        order.order_status = "confirmed"
        order.updated_at   = datetime.utcnow()

        db.commit()
        db.refresh(payment)
        return payment

    except HTTPException:
        db.rollback(); raise
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error during payment")


def get_payment_by_order(db: Session, order_id: int, user_id: int) -> Payment:
    order = db.query(OrderHistory).filter(
        OrderHistory.id      == order_id,
        OrderHistory.user_id == user_id,
    ).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    payment = db.query(Payment).filter(
        Payment.order_id    == order_id,
        Payment.deleted_at.is_(None),
    ).first()
    if not payment:
        raise HTTPException(status_code=404, detail="No payment found for this order")
    return payment


def get_all_payments(db: Session):
    return db.query(Payment).filter(Payment.deleted_at.is_(None)).all()


def refund_payment(db: Session, payment_id: int):
    payment = db.query(Payment).filter(
        Payment.id == payment_id,
        Payment.deleted_at.is_(None),
    ).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.payment_status != "completed":
        raise HTTPException(status_code=400, detail="Only completed payments can be refunded")

    payment.payment_status = "refunded"
    payment.updated_at     = datetime.utcnow()
    db.commit()
    return {"message": "Payment refunded successfully"}
