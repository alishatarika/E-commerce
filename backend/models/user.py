from sqlalchemy import Column, Integer, String, Boolean, DateTime, text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base

class User(Base):
    __tablename__ = "user"
    id          = Column(Integer, primary_key=True, index=True)
    username    = Column(String(255), unique=True, nullable=False)
    email       = Column(String(150), unique=True, nullable=False)
    phonenumber = Column(String(20),  nullable=True)
    password    = Column(String(255), nullable=False)
    role        = Column(String(50),  default="customer", nullable=False)
    status      = Column(Boolean, default=True,  server_default=text("true"),  nullable=False)
    is_verified = Column(Boolean, default=False, server_default=text("false"), nullable=False)
    created_at  = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at  = Column(DateTime(timezone=True), nullable=True)
    deleted_at  = Column(DateTime(timezone=True), nullable=True)
    addresses  = relationship("Address",      back_populates="user", cascade="all, delete-orphan")
    cart_items = relationship("Cart",         back_populates="user")
    orders     = relationship("OrderHistory", back_populates="user")
    otps       = relationship("OTP",          back_populates="user", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id":          self.id,
            "username":    self.username,
            "email":       self.email,
            "phonenumber": self.phonenumber,
            "role":        self.role,
            "status":      self.status,
            "is_verified": self.is_verified,
        }