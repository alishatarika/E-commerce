from pydantic import BaseModel, validator
from typing import Optional, List


class CartAddSchema(BaseModel):
    product_id: int
    quantity:   int = 1

    @validator("quantity")
    def qty_valid(cls, v):
        if v <= 0: raise ValueError("Quantity must be at least 1")
        return v

class CartUpdateSchema(BaseModel):
    quantity: int

    @validator("quantity")
    def qty_valid(cls, v):
        if v <= 0: raise ValueError("Quantity must be at least 1")
        return v