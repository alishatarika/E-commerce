from sqlalchemy import Column, Integer, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class OrderItem(Base):
    __tablename__ = "order_item"
    id         = Column(Integer, primary_key=True, index=True)
    order_id   = Column(Integer, ForeignKey("order_history.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("product.id",       ondelete="CASCADE"), nullable=False)
    quantity   = Column(Integer, nullable=False)
    unit_price = Column(Float,   nullable=False)   
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    order   = relationship("OrderHistory", back_populates="order_items")
    product = relationship("Product",      back_populates="order_items")

    def to_dict(self):
        return {
            "id":           self.id,
            "order_id":     self.order_id,
            "product_id":   self.product_id,
            "product_name": self.product.product_name if self.product else None,
            "quantity":     self.quantity,
            "unit_price":   self.unit_price,
            "subtotal":     round(self.quantity * self.unit_price, 2),
        }
