from sqlalchemy import Column, Integer, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class Cart(Base):
    __tablename__ = "cart"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("user.id",    ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("product.id", ondelete="CASCADE"), nullable=False)  # was Product_id
    quantity   = Column(Integer, default=1, nullable=False)
    status     = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    user    = relationship("User",    back_populates="cart_items")
    product = relationship("Product", back_populates="cart_items")

    def to_dict(self):
        images = []
        if self.product and hasattr(self.product, "images"):
            images = [{"image_url": img.image_url} for img in self.product.images]

        return {
           "id":       self.id,
            "user_id":  self.user_id,
            "quantity": self.quantity,
            "status":   self.status,
            "subtotal": (self.product.price * self.quantity) if self.product else 0,
            "product": {
            "id":           self.product_id,
            "product_name": self.product.product_name if self.product else None,
            "price":        self.product.price        if self.product else None,
            "images":       images,
            }
            }