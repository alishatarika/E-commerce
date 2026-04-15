from pydantic import BaseModel, validator
from typing import Optional, List

# ── CATEGORY ─────────────────────────────────────────────────────────────────
class CategoryCreateSchema(BaseModel):
    category_name: str
    product_id:    Optional[int] = None

class CategoryUpdateSchema(BaseModel):
    category_name: Optional[str] = None
    product_id:    Optional[int] = None
    status:        Optional[bool]= None