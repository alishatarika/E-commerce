from fastapi import HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from datetime import datetime
from models.productCategory import ProductCategory
from schemas.category import CategoryCreateSchema, CategoryUpdateSchema


def get_all_categories(db: Session):
    return db.query(ProductCategory).filter(
        ProductCategory.deleted_at.is_(None),
        ProductCategory.status == True,
    ).all()


def get_category(db: Session, category_id: int) -> ProductCategory:
    c = db.query(ProductCategory).filter(
        ProductCategory.id == category_id,
        ProductCategory.deleted_at.is_(None),
    ).first()
    if not c:
        raise HTTPException(status_code=404, detail="Category not found")
    return c


def create_category(db: Session, data: CategoryCreateSchema):
    if db.query(ProductCategory).filter(
        ProductCategory.category_name == data.category_name,
        ProductCategory.deleted_at.is_(None),
    ).first():
        raise HTTPException(status_code=400, detail="Category name already exists")
    cat = ProductCategory(category_name=data.category_name)  # ✅
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


def update_category(db: Session, category_id: int, data: CategoryUpdateSchema):
    cat = get_category(db, category_id)
    if data.category_name is not None: cat.category_name = data.category_name
    if data.product_id    is not None: cat.product_id    = data.product_id
    if data.status        is not None: cat.status        = data.status
    cat.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(cat)
    return cat


def delete_category(db: Session, category_id: int):
    cat            = get_category(db, category_id)
    cat.deleted_at = datetime.utcnow()
    cat.status     = False
    db.commit()
    return {"message": "Category deleted"}
