from sqlalchemy import Column, Integer, String, Boolean, DateTime, Float, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class Payment(Base):
    __tablename__ = "payment"
    id             = Column(Integer, primary_key=True, index=True)
    order_id       = Column(Integer, ForeignKey("order_history.id", ondelete="CASCADE"),
                            nullable=False, unique=True)   
    payment_method = Column(String(150), nullable=False)  
    amount         = Column(Float,       nullable=False)  
    payment_status = Column(String(50),  default="pending", nullable=False)
    status         = Column(Boolean, default=True, nullable=False)
    created_at     = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at     = Column(DateTime(timezone=True), nullable=True)
    deleted_at     = Column(DateTime(timezone=True), nullable=True)
    order = relationship("OrderHistory", back_populates="payment")
    def to_dict(self):
        return {
            "id":             self.id,
            "order_id":       self.order_id,
            "payment_method": self.payment_method,
            "amount":         self.amount,
            "payment_status": self.payment_status,
            "status":         self.status,
            "created_at":     str(self.created_at),
        }
