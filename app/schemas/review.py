from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from typing import Optional

class ReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5, description="Rating must be between 1 and 5")
    comment: Optional[str] = None

class UserReviewInfo(BaseModel):
    email: str
    full_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class ReviewOut(BaseModel):
    id: int
    user_id: int
    product_id: int
    rating: int
    comment: Optional[str] = None
    created_at: datetime
    user: Optional[UserReviewInfo] = None

    model_config = ConfigDict(from_attributes=True)
