from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional
from datetime import datetime
from app.schemas.product import ProductOut

class OrderItemOut(BaseModel):
    id: int
    product_id: Optional[int] = None
    quantity: int
    price_at_purchase: float
    product: Optional[ProductOut] = None

    model_config = ConfigDict(from_attributes=True)

class OrderOut(BaseModel):
    id: int
    user_id: int
    status: str
    total_amount: float
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemOut]

    model_config = ConfigDict(from_attributes=True)

class OrderStatusUpdate(BaseModel):
    status: str = Field(..., description="Must be one of: pending, processing, shipped, delivered, cancelled")
