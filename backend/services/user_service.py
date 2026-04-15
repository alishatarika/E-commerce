from fastapi import HTTPException
from sqlalchemy.orm import Session
from datetime import datetime, timezone
from models.user import User
from schemas.user import UserUpdateSchema, ChangePasswordSchema
from utils.hashing import hash_password, verify_password


# ─── Helpers ──────────────────────────────────────────────────────────────────

def get_user_by_id(db: Session, user_id: int) -> User:
    user = db.query(User).filter(User.id == user_id, User.deleted_at.is_(None)).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


# ─── Read ─────────────────────────────────────────────────────────────────────

def get_all_users(db: Session):
    """Return only non-deleted users."""
    return db.query(User).filter(User.deleted_at.is_(None)).all()


# ─── Profile ──────────────────────────────────────────────────────────────────

def update_profile(db: Session, user_id: int, data: UserUpdateSchema) -> User:
    user = get_user_by_id(db, user_id)

    if data.username:
        existing = db.query(User).filter(
            User.username == data.username,
            User.id != user_id,
            User.deleted_at.is_(None)
        ).first()
        if existing:
            raise HTTPException(status_code=400, detail="Username already taken")
        user.username = data.username

    if data.phonenumber is not None:
        user.phonenumber = data.phonenumber

    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)
    return user


def change_password(db: Session, user_id: int, data: ChangePasswordSchema):
    user = get_user_by_id(db, user_id)

    if not verify_password(data.old_password, user.password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")

    if data.new_password != data.confirm_new_password:
        raise HTTPException(status_code=400, detail="New passwords do not match")

    if len(data.new_password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    user.password   = hash_password(data.new_password)
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Password changed successfully"}


# ─── Admin: Status ────────────────────────────────────────────────────────────

def activate_user(db: Session, user_id: int):
    """Set user status to active (True)."""
    user = get_user_by_id(db, user_id)
    user.status     = True
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "User activated successfully"}


def deactivate_user(db: Session, user_id: int):
    """Set user status to inactive (False)."""
    user = get_user_by_id(db, user_id)
    user.status     = False
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "User deactivated successfully"}


# ─── Admin: Delete ────────────────────────────────────────────────────────────

def delete_user(db: Session, user_id: int):
    """Admin hard-deletes a user by ID (removes from DB entirely)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    db.delete(user)
    db.commit()
    return {"message": "User permanently deleted"}


# ─── Self: Delete ─────────────────────────────────────────────────────────────

def delete_account(db: Session, user_id: int):
    """User soft-deletes their own account (sets deleted_at)."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.deleted_at = datetime.now(timezone.utc)
    user.status     = False
    user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Account deleted successfully"}