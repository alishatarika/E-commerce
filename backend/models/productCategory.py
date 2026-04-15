from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class ProductCategory(Base):
    __tablename__ = "product_category"

    id            = Column(Integer, primary_key=True, index=True)
    category_name = Column(String(150), unique=True, nullable=False)
    status        = Column(Boolean, default=True, nullable=False)
    created_at    = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at    = Column(DateTime(timezone=True), nullable=True)
    deleted_at    = Column(DateTime(timezone=True), nullable=True)

    products = relationship("Product", back_populates="category")  

    def to_dict(self):
        return {
            "id":            self.id,
            "category_name": self.category_name,
            "status":        self.status,
        }