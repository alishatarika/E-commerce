from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class Address(Base):
    __tablename__ = "address"
    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    label      = Column(String(50),  default="home", nullable=False)   # home | work | other
    street     = Column(String(255), nullable=False)
    city       = Column(String(100), nullable=False)
    state      = Column(String(100), nullable=False)
    zip_code   = Column(String(20),  nullable=False)
    country    = Column(String(100), nullable=False, default="India")
    is_default = Column(Boolean,     default=False,  nullable=False)
    status     = Column(Boolean,     default=True,   nullable=False)
    full_name  = Column(String(150), nullable=True)
    phone      = Column(String(30),  nullable=True)
    email      = Column(String(150), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    user   = relationship("User",         back_populates="addresses")
    orders = relationship("OrderHistory", back_populates="address")

    def to_dict(self):
        return {
            "id":         self.id,
            "user_id":    self.user_id,
            "label":      self.label,
            "street":     self.street,
            "city":       self.city,
            "state":      self.state,
            "zip_code":   self.zip_code,
            "country":    self.country,
            "is_default": self.is_default,
            "full_name":  self.full_name,
            "phone":      self.phone,
            "email":      self.email,
        }