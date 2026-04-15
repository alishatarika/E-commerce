from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user
from services import cart_service
from schemas.cart import CartAddSchema, CartUpdateSchema

router = APIRouter(prefix="/cart", tags=["Cart"])


@router.get("/")
def view_cart(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    return cart_service.get_cart(db, current_user.id)


@router.post("/", status_code=201)
def add_to_cart(
    data: CartAddSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    item = cart_service.add_to_cart(db, current_user.id, data)
    return {"message": "Item added to cart", "cart_item": item.to_dict()}


@router.put("/{cart_id}")
def update_cart_item(
    cart_id: int,
    data: CartUpdateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    item = cart_service.update_cart_item(db, current_user.id, cart_id, data)
    return {"message": "Cart updated", "cart_item": item.to_dict()}


@router.delete("/clear")
def clear_cart(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    cart_service.clear_cart(db, current_user.id)
    return {"message": "Cart cleared"}


@router.delete("/{cart_id}")
def remove_from_cart(
    cart_id: int,
    db:  Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return cart_service.remove_from_cart(db, current_user.id, cart_id)
