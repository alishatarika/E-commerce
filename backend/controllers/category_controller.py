from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user
from services import category_service
from schemas.category import CategoryCreateSchema, CategoryUpdateSchema

router = APIRouter(prefix="/categories", tags=["Categories"])


@router.get("/")
def list_categories(db: Session = Depends(get_db)):
    cats = category_service.get_all_categories(db)
    return {"categories": [c.to_dict() for c in cats]}


@router.get("/{category_id}")
def get_category(category_id: int, db: Session = Depends(get_db)):
    return category_service.get_category_or_404(db, category_id).to_dict()


@router.post("/", status_code=201)
def create_category(
    data:  CategoryCreateSchema,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    cat = category_service.create_category(db, data)
    return {"message": "Category created", "category": cat.to_dict()}


@router.put("/{category_id}")
def update_category(
    category_id: int,
    data:  CategoryUpdateSchema,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    cat = category_service.update_category(db, category_id, data)
    return {"message": "Category updated", "category": cat.to_dict()}


@router.delete("/{category_id}")
def delete_category(
    category_id: int,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    return category_service.delete_category(db, category_id)
