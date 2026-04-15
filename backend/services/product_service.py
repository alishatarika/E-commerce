from sqlalchemy.orm import Session, joinedload
from models.product import Product
from models.productCategory import ProductCategory
from fastapi import HTTPException
from datetime import datetime, timezone


def get_all_products(db: Session):
    return (
        db.query(Product)
        .options(joinedload(Product.category))
        .filter(Product.deleted_at.is_(None))
        .all()
    )


def search_products(db: Session, keyword: str):
    return (
        db.query(Product)
        .options(joinedload(Product.category))
        .filter(
            Product.product_name.ilike(f"%{keyword}%"),
            Product.deleted_at.is_(None)
        )
        .all()
    )


def get_product_or_404(db: Session, product_id: int):
    product = (
        db.query(Product)
        .options(joinedload(Product.category))
        .filter(Product.id == product_id, Product.deleted_at.is_(None))
        .first()
    )
    if not product:
        raise HTTPException(404, "Product not found")
    return product


def _get_category_or_400(db: Session, category_id: int):
    """Raises 400 if category doesn't exist."""
    category = db.query(ProductCategory).filter(
        ProductCategory.id == category_id,
        # ✅ removed deleted_at filter — only filter it if your DB has that column migrated
    ).first()
    if not category:
        raise HTTPException(400, f"Category with id {category_id} does not exist")
    return category


def create_product(db: Session, data):
    _get_category_or_400(db, data.category_id)

    existing = db.query(Product).filter(
        Product.product_name == data.product_name,
        Product.deleted_at.is_(None)
    ).first()
    if existing:
        raise HTTPException(400, "A product with this name already exists")

    product = Product(
        product_name = data.product_name,
        price        = data.price,
        description  = data.description,
        quantity     = data.quantity,
        category_id  = data.category_id,
        status       = True,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def update_product(db: Session, product_id: int, data):
    product = get_product_or_404(db, product_id)

    if data.product_name is not None:
        duplicate = db.query(Product).filter(
            Product.product_name == data.product_name,
            Product.id != product_id,
            Product.deleted_at.is_(None)
        ).first()
        if duplicate:
            raise HTTPException(400, "A product with this name already exists")
        product.product_name = data.product_name

    if data.price       is not None: product.price       = data.price
    if data.description is not None: product.description = data.description
    if data.quantity    is not None: product.quantity    = data.quantity
    if data.status      is not None: product.status      = data.status

    if data.category_id is not None:
        _get_category_or_400(db, data.category_id)
        product.category_id = data.category_id

    product.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(product)
    return product


def delete_product(db: Session, product_id: int):
    product = get_product_or_404(db, product_id)
    product.deleted_at = datetime.now(timezone.utc)
    db.commit()
    return {"message": "Product deleted successfully"}


def add_product_image(db: Session, data):
    from models.productImage import ProductImage
    product = get_product_or_404(db, data.product_id)
    image = ProductImage(product_id=product.id, image_url=data.image_url)
    db.add(image)
    db.commit()
    db.refresh(image)
    return image


def delete_product_image(db: Session, image_id: int):
    from models.productImage import ProductImage
    image = db.query(ProductImage).filter(ProductImage.id == image_id).first()
    if not image:
        raise HTTPException(404, "Image not found")
    db.delete(image)
    db.commit()
    return {"message": "Image deleted successfully"}