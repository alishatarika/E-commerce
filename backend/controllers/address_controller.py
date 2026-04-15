from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user
from services import address_service
from schemas.address import AddressCreateSchema, AddressUpdateSchema

router = APIRouter(prefix="/addresses", tags=["Addresses"])

@router.get("/")
def get_my_addresses(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    addrs = address_service.get_user_addresses(db, current_user.id)
    return {"addresses": [a.to_dict() for a in addrs]}


@router.post("/", status_code=201)
def add_address(
    data: AddressCreateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    addr = address_service.create_address(db, current_user.id, data)
    return {"message": "Address added", "address": addr.to_dict()}


@router.put("/{address_id}")
def update_address(
    address_id: int,
    data: AddressUpdateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    addr = address_service.update_address(db, address_id, current_user.id, data)
    return {"message": "Address updated", "address": addr.to_dict()}


@router.patch("/{address_id}/set-default")
def set_default(
    address_id: int,
    db:  Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    addr = address_service.set_default_address(db, address_id, current_user.id)
    return {"message": "Default address set", "address": addr.to_dict()}


@router.delete("/{address_id}")
def delete_address(
    address_id: int,
    db:  Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return address_service.delete_address(db, address_id, current_user.id)
