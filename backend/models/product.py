from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class Product(Base):
    __tablename__ = "product"

    id           = Column(Integer, primary_key=True, index=True)
    product_name = Column(String(150), unique=True, nullable=False)
    price        = Column(Float, nullable=False)
    description  = Column(Text, nullable=True)
    quantity     = Column(Integer, default=0, nullable=False)
    status       = Column(Boolean, default=True, nullable=False)
    category_id  = Column(Integer, ForeignKey("product_category.id"), nullable=True)

    created_at   = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at   = Column(DateTime(timezone=True), nullable=True)
    deleted_at   = Column(DateTime(timezone=True), nullable=True)

    category    = relationship("ProductCategory", back_populates="products")

    images      = relationship("ProductImage",  back_populates="product")
    cart_items  = relationship("Cart",          back_populates="product")
    order_items = relationship("OrderItem",     back_populates="product")

    def to_dict(self):
        return {
            "id":           self.id,
            "product_name": self.product_name,
            "price":        self.price,
            "description":  self.description,
            "quantity":     self.quantity,
            "status":       self.status,
            "category_id":  self.category_id,
            "category":     self.category.to_dict() if self.category else None,
            "categories":   [],   # kept for frontend compatibility
            "images":       [i.to_dict() for i in self.images] if self.images else [],
        }