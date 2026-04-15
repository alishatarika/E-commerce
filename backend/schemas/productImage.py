from pydantic import BaseModel, validator
class ProductImageCreateSchema(BaseModel):
    product_id: int
    image_url:  str
