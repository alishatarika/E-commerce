from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user  # ✅ FIX: removed duplicate import
from services import order_service
from schemas.order import OrderCreateSchema, OrderStatusUpdateSchema

router = APIRouter(prefix="/orders", tags=["Orders"])


# ── Customer ──────────────────────────────────────────────────────────────────
@router.post("/", status_code=201)
def place_order(
    data: OrderCreateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Place an order from all current cart items. Requires an address_id."""
    order = order_service.create_order_from_cart(db, current_user.id, data)
    return {"message": "Order placed successfully", "order": order.to_dict()}


@router.get("/my-orders")
def get_my_orders(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return {"orders": order_service.get_user_orders(db, current_user.id)}


@router.get("/my-orders/{order_id}")
def get_my_order(
    order_id: int,
    db:  Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    order = order_service.get_order_or_404(db, order_id, user_id=current_user.id)
    return order.to_dict()


@router.post("/my-orders/{order_id}/cancel")
def cancel_my_order(
    order_id: int,
    db:  Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return order_service.cancel_order(db, order_id, current_user.id)


# ── Admin ─────────────────────────────────────────────────────────────────────
@router.get("/admin/all")
def get_all_orders(
    db: Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    orders = order_service.get_all_orders(db)
    return {"orders": [o.to_dict() for o in orders]}


@router.put("/admin/{order_id}/status")
def update_order_status(
    order_id: int,
    data: OrderStatusUpdateSchema,
    db:   Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    order = order_service.admin_update_status(db, order_id, data.order_status)
    return {"message": "Status updated", "order": order.to_dict()}