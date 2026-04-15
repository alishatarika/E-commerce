from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user
from services import user_service
from schemas.user import UserUpdateSchema, ChangePasswordSchema

router = APIRouter(prefix="/users", tags=["Users"])


# ─── Current User ─────────────────────────────────────────────────────────────

@router.get("/me")
def get_me(current_user=Depends(get_current_user)):
    return current_user.to_dict()


@router.put("/me")
def update_me(
    data: UserUpdateSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    user = user_service.update_profile(db, current_user.id, data)
    return {"message": "Profile updated", "user": user.to_dict()}


@router.post("/me/change-password")
def change_password(
    data: ChangePasswordSchema,
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return user_service.change_password(db, current_user.id, data)


@router.delete("/me")
def delete_my_account(
    db:   Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    """Soft-delete the authenticated user's own account."""
    return user_service.delete_account(db, current_user.id)


# ─── Admin ────────────────────────────────────────────────────────────────────

@router.get("/admin/all")
def get_all_users(
    db:   Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    """Returns all non-deleted users."""
    users = user_service.get_all_users(db)
    return {"users": [u.to_dict() for u in users]}


@router.put("/admin/{user_id}/activate")
def activate_user(
    user_id: int,
    db:      Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    """Set user status to active (True)."""
    return user_service.activate_user(db, user_id)


@router.put("/admin/{user_id}/deactivate")
def deactivate_user(
    user_id: int,
    db:      Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    """Set user status to inactive (False)."""
    return user_service.deactivate_user(db, user_id)


@router.delete("/admin/{user_id}")
def delete_user(
    user_id: int,
    db:      Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    """Hard-delete a user permanently from the database."""
    return user_service.delete_user(db, user_id)