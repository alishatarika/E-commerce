# schemas/product_schema.py
from pydantic import BaseModel, validator
from typing import Optional


class ProductCreateSchema(BaseModel):
    product_name: str
    price:        float
    description:  Optional[str] = None
    quantity:     int
    category_id:  int                    # ← single FK, not a list

    @validator("product_name")
    def name_valid(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Product name cannot be empty")
        if len(v) < 2:
            raise ValueError("Product name must be at least 2 characters")
        if len(v) > 150:
            raise ValueError("Product name cannot exceed 150 characters")
        return v

    @validator("price")
    def price_valid(cls, v):
        if v <= 0:
            raise ValueError("Price must be greater than 0")
        if v > 1_000_000:
            raise ValueError("Price is unrealistically high")
        return round(v, 2)

    @validator("quantity")
    def qty_valid(cls, v):
        if v < 0:
            raise ValueError("Quantity cannot be negative")
        return v

    @validator("description")
    def desc_valid(cls, v):
        if v is not None:
            v = v.strip()
            if len(v) > 2000:
                raise ValueError("Description cannot exceed 2000 characters")
            return v if v else None
        return v

    @validator("category_id")
    def cat_valid(cls, v):
        if v <= 0:
            raise ValueError("category_id must be a positive integer")
        return v


class ProductUpdateSchema(BaseModel):
    product_name: Optional[str]   = None
    price:        Optional[float] = None
    description:  Optional[str]   = None
    quantity:     Optional[int]   = None
    status:       Optional[bool]  = None
    category_id:  Optional[int]   = None  # ← single FK, not a list

    @validator("product_name")
    def name_valid(cls, v):
        if v is not None:
            v = v.strip()
            if not v:
                raise ValueError("Product name cannot be empty")
            if len(v) < 2:
                raise ValueError("Product name must be at least 2 characters")
            if len(v) > 150:
                raise ValueError("Product name cannot exceed 150 characters")
        return v

    @validator("price")
    def price_valid(cls, v):
        if v is not None:
            if v <= 0:
                raise ValueError("Price must be greater than 0")
            if v > 1_000_000:
                raise ValueError("Price is unrealistically high")
            return round(v, 2)
        return v

    @validator("quantity")
    def qty_valid(cls, v):
        if v is not None and v < 0:
            raise ValueError("Quantity cannot be negative")
        return v

    @validator("description")
    def desc_valid(cls, v):
        if v is not None:
            v = v.strip()
            if len(v) > 2000:
                raise ValueError("Description cannot exceed 2000 characters")
            return v if v else None
        return v

    @validator("category_id")
    def cat_valid(cls, v):
        if v is not None and v <= 0:
            raise ValueError("category_id must be a positive integer")
        return v


