from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class OrderHistory(Base):
    __tablename__ = "order_history"

    id           = Column(Integer, primary_key=True, index=True)
    user_id      = Column(Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    address_id   = Column(Integer, ForeignKey("address.id", ondelete="SET NULL"), nullable=True)
    amount       = Column(Float, nullable=False)
    order_status = Column(String(50), default="pending", nullable=False)
    created_at   = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at   = Column(DateTime(timezone=True), nullable=True)
    deleted_at   = Column(DateTime(timezone=True), nullable=True)
    user        = relationship("User",         back_populates="orders")
    address     = relationship("Address",      back_populates="orders")
    order_items = relationship("OrderItem",    back_populates="order", cascade="all, delete-orphan")
    payment     = relationship("Payment",      back_populates="order",    uselist=False)

    def to_dict(self):
        return {
            "id":           self.id,
            "amount":       self.amount,
            "order_status": self.order_status,
            "created_at":   self.created_at.isoformat() if self.created_at else None,
            "items": [
                {
                    "product_name": item.product.product_name if item.product else f"Product #{item.product_id}",
                    "quantity":     item.quantity,
                    "unit_price":   item.unit_price,
                    "subtotal":     round(item.quantity * item.unit_price, 2),
                }
                for item in (self.order_items or [])
            ],
            "address": {
                "street":  self.address.street,
                "city":    self.address.city,
                "country": self.address.country,
            } if self.address else None,
        }