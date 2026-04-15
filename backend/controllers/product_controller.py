from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database.connection import get_db
from middleware.auth import get_current_user
from services import product_service
from schemas.product import ProductCreateSchema, ProductUpdateSchema
from schemas.productImage import ProductImageCreateSchema


router = APIRouter(prefix="/products", tags=["Products"])

@router.get("/")
def list_products(db: Session = Depends(get_db)):
    products = product_service.get_all_products(db)
    return {"products": [p.to_dict() for p in products]}


@router.get("/search")
def search_products(keyword: str, db: Session = Depends(get_db)):
    products = product_service.search_products(db, keyword)
    return {"products": [p.to_dict() for p in products]}


@router.get("/{product_id}")
def get_product(product_id: int, db: Session = Depends(get_db)):
    return product_service.get_product_or_404(db, product_id).to_dict()

@router.post("/", status_code=201)
def create_product(
    data:  ProductCreateSchema,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    product = product_service.create_product(db, data)
    return {"message": "Product created", "product": product.to_dict()}


@router.put("/{product_id}")
def update_product(
    product_id: int,
    data:  ProductUpdateSchema,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    product = product_service.update_product(db, product_id, data)
    return {"message": "Product updated", "product": product.to_dict()}


@router.delete("/{product_id}")
def delete_product(
    product_id: int,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    return product_service.delete_product(db, product_id)


@router.post("/{product_id}/images", status_code=201)
def add_image(
    data:  ProductImageCreateSchema,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    img = product_service.add_product_image(db, data)
    return {"message": "Image added", "image": img.to_dict()}


@router.delete("/images/{image_id}")
def delete_image(
    image_id: int,
    db:    Session = Depends(get_db),
    admin=Depends(get_current_user),
):
    return product_service.delete_product_image(db, image_id)
