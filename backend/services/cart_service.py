from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime, timezone
from models.cart import Cart
from models.product import Product
from schemas.cart import CartAddSchema, CartUpdateSchema


def get_cart(db: Session, user_id: int):
    items = db.query(Cart).filter(
        Cart.user_id == user_id,
        Cart.deleted_at.is_(None),
        Cart.status.is_(True),
    ).all()

    total = sum((i.product.price * i.quantity) for i in items if i.product)
    return {
        "cart_items": [i.to_dict() for i in items],
        "total": round(total, 2),
        "count": sum(i.quantity for i in items),
    }


def add_to_cart(db: Session, user_id: int, data: CartAddSchema):
    try:
        product = db.query(Product).filter(
            Product.id == data.product_id,
            Product.deleted_at.is_(None),
            Product.status.is_(True),
        ).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product not found or unavailable")

        existing = db.query(Cart).filter(
            Cart.user_id    == user_id,
            Cart.product_id == data.product_id,
            Cart.deleted_at.is_(None),
            Cart.status.is_(True),
        ).first()

        new_qty = (existing.quantity + data.quantity) if existing else data.quantity

        if product.quantity < new_qty:
            raise HTTPException(
                status_code=400,
                detail=f"Only {product.quantity} unit(s) available in stock"
            )

        if existing:
            existing.quantity   = new_qty
            existing.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(existing)
            return existing
        else:
            item = Cart(user_id=user_id, product_id=data.product_id, quantity=data.quantity)
            db.add(item)
            db.commit()
            db.refresh(item)
            return item

    except HTTPException:
        db.rollback(); raise
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="Database error")


def update_cart_item(db: Session, user_id: int, cart_id: int, data: CartUpdateSchema):
    item = db.query(Cart).filter(
        Cart.id      == cart_id,
        Cart.user_id == user_id,
        Cart.deleted_at.is_(None),
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")

    if item.product and item.product.quantity < data.quantity:
        raise HTTPException(status_code=400, detail=f"Only {item.product.quantity} available in stock")

    item.quantity   = data.quantity
    item.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)
    return item


def remove_from_cart(db: Session, user_id: int, cart_id: int):
    item = db.query(Cart).filter(
        Cart.id      == cart_id,
        Cart.user_id == user_id,
        Cart.deleted_at.is_(None),
    ).first()
    if not item:
        raise HTTPException(status_code=404, detail="Cart item not found")

    item.deleted_at = datetime.now(timezone.utc)
    item.status     = False
    db.commit()
    return {"message": "Item removed from cart"}


def clear_cart(db: Session, user_id: int):
    db.query(Cart).filter(
        Cart.user_id == user_id,
        Cart.deleted_at.is_(None),
    ).update({"deleted_at": datetime.now(timezone.utc), "status": False})
    db.commit()