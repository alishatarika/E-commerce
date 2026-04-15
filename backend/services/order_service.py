from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime
from models.orderHistory import OrderHistory
from models.orderItem    import OrderItem
from models.cart         import Cart
from models.product      import Product
from models.address      import Address
from schemas.order       import OrderCreateSchema
from services.cart_service import clear_cart


def create_order_from_cart(db: Session, user_id: int, data: OrderCreateSchema) -> OrderHistory:
    try:
        address = db.query(Address).filter(
            Address.id      == data.address_id,
            Address.user_id == user_id,
            Address.deleted_at.is_(None),
        ).first()
        if not address:
            raise HTTPException(status_code=404, detail="Address not found")

        # 2. Load cart items
        cart_items = db.query(Cart).filter(
            Cart.user_id    == user_id,
            Cart.deleted_at.is_(None),
            Cart.status     == True,
        ).all()
        if not cart_items:
            raise HTTPException(status_code=400, detail="Your cart is empty")

        # 3. Validate stock for ALL items before touching anything
        total     = 0.0
        validated = []
        for ci in cart_items:
            product = db.query(Product).filter(
                Product.id         == ci.product_id,
                Product.deleted_at.is_(None),
                Product.status     == True,
            ).first()
            if not product:
                raise HTTPException(
                    status_code=400,
                    detail=f"Product ID {ci.product_id} is no longer available"
                )
            if product.quantity < ci.quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"'{product.product_name}': only {product.quantity} left in stock"
                )
            total += product.price * ci.quantity
            validated.append((product, ci.quantity, product.price))

        order = OrderHistory(
            user_id      = user_id,
            address_id   = data.address_id,
            amount       = round(total, 2),
            order_status = "pending",
        )
        db.add(order)
        db.flush()
        for product, qty, unit_price in validated:
            db.add(OrderItem(
                order_id   = order.id,
                product_id = product.id,
                quantity   = qty,
                unit_price = unit_price,
            ))
            product.quantity -= qty  

        db.commit()
        db.refresh(order)
        clear_cart(db, user_id)

        return order

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as e:
        db.rollback()
        print("DB error creating order:", e)
        raise HTTPException(status_code=500, detail="Database error while creating order")


def get_user_orders(db: Session, user_id: int):
    orders = (
        db.query(OrderHistory)
        .options(
            joinedload(OrderHistory.order_items).joinedload(OrderItem.product),  
            joinedload(OrderHistory.address),                                     
        )
        .filter(
            OrderHistory.user_id    == user_id,
            OrderHistory.deleted_at.is_(None),
        )
        .order_by(OrderHistory.created_at.desc())
        .all()
    )
    return [o.to_dict() for o in orders]


def get_order_or_404(db: Session, order_id: int, user_id: int = None) -> OrderHistory:
    q = (
        db.query(OrderHistory)
        .options(
            joinedload(OrderHistory.order_items).joinedload(OrderItem.product),
            joinedload(OrderHistory.address),
        )
        .filter(
            OrderHistory.id == order_id,
            OrderHistory.deleted_at.is_(None),
        )
    )
    if user_id:
        q = q.filter(OrderHistory.user_id == user_id)

    order = q.first()
    print(f"Looking for order {order_id} with user_id {user_id}, found: {order}")
    
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order

def cancel_order(db: Session, order_id: int, user_id: int):
    order = get_order_or_404(db, order_id, user_id)

    if order.order_status in ("shipped", "delivered"):
        raise HTTPException(status_code=400, detail="Cannot cancel a shipped or delivered order")

    if order.order_status == "cancelled":
        raise HTTPException(status_code=400, detail="Order is already cancelled")

    for item in order.order_items:
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if product:
            product.quantity += item.quantity

    order.order_status = "cancelled"
    order.updated_at   = datetime.utcnow()
    db.commit()
    return {"message": "Order cancelled successfully"}


# ── Admin ─────────────────────────────────────────────────────────────────────
def get_all_orders(db: Session):
    return (
        db.query(OrderHistory)
        .options(
            joinedload(OrderHistory.order_items).joinedload(OrderItem.product),
            joinedload(OrderHistory.address),
        )
        .filter(OrderHistory.deleted_at.is_(None))
        .order_by(OrderHistory.created_at.desc())
        .all()
    )


def admin_update_status(db: Session, order_id: int, new_status: str):
    valid = {"pending", "confirmed", "shipped", "delivered", "cancelled"}
    if new_status not in valid:
        raise HTTPException(
            status_code=400,
            detail=f"Status must be one of: {', '.join(sorted(valid))}"
        )

    order = get_order_or_404(db, order_id)
    order.order_status = new_status
    order.updated_at   = datetime.utcnow()
    db.commit()
    db.refresh(order)
    return order