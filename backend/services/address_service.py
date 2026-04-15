from sqlalchemy.orm import Session
from fastapi import HTTPException
from datetime import datetime

from models.address import Address
from schemas.address import AddressCreateSchema, AddressUpdateSchema


def get_user_addresses(db: Session, user_id: int):
    return (
        db.query(Address)
        .filter(Address.user_id == user_id, Address.deleted_at.is_(None))
        .order_by(Address.is_default.desc(), Address.created_at.desc())
        .all()
    )


def get_address_or_404(db: Session, address_id: int, user_id: int) -> Address:
    addr = (
        db.query(Address)
        .filter(
            Address.id == address_id,
            Address.user_id == user_id,
            Address.deleted_at.is_(None),
        )
        .first()
    )
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found")
    return addr


def create_address(db: Session, user_id: int, data: AddressCreateSchema) -> Address:
    addr = Address(
        user_id    = user_id,
        label      = data.label,
        street     = data.street,
        city       = data.city,
        state      = data.state,
        zip_code   = data.zip_code,
        country    = data.country,
        is_default = data.is_default,
        full_name  = data.full_name,  
        phone      = data.phone,
        email      = data.email,

    )

    if data.is_default:
        _clear_default(db, user_id)

    db.add(addr)
    db.commit()
    db.refresh(addr)
    return addr


def update_address(db: Session, address_id: int, user_id: int, data: AddressUpdateSchema) -> Address:
    addr = get_address_or_404(db, address_id, user_id)
    if data.label      is not None: addr.label      = data.label
    if data.street     is not None: addr.street     = data.street
    if data.city       is not None: addr.city       = data.city
    if data.state      is not None: addr.state      = data.state
    if data.zip_code   is not None: addr.zip_code   = data.zip_code
    if data.country    is not None: addr.country    = data.country
    if data.full_name  is not None: addr.full_name  = data.full_name
    if data.phone      is not None: addr.phone      = data.phone
    if data.email      is not None: addr.email      = data.email
    if data.is_default is True:
        _clear_default(db, user_id)
        addr.is_default = True
    elif data.is_default is False:
        addr.is_default = False

    addr.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(addr)
    return addr


def set_default_address(db: Session, address_id: int, user_id: int) -> Address:
    addr = get_address_or_404(db, address_id, user_id)
    _clear_default(db, user_id)
    addr.is_default = True
    addr.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(addr)
    return addr


def delete_address(db: Session, address_id: int, user_id: int):
    addr = get_address_or_404(db, address_id, user_id)
    addr.deleted_at = datetime.utcnow()
    db.commit()
    return {"message": "Address deleted successfully"}


def _clear_default(db: Session, user_id: int):
    """Unset is_default for all addresses belonging to this user."""
    db.query(Address).filter(
        Address.user_id == user_id,
        Address.deleted_at.is_(None),
    ).update({"is_default": False})