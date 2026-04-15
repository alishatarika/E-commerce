from pydantic import BaseModel, validator
from typing import Optional, List
class OrderCreateSchema(BaseModel):
    address_id: int   # user picks a saved address

class OrderStatusUpdateSchema(BaseModel):
    order_status: str