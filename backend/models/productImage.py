from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database.connection import Base


class ProductImage(Base):
    __tablename__ = "product_image"

    id         = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("product.id", ondelete="CASCADE"), nullable=False)
    image_url  = Column(String(500), nullable=False)
    status     = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), nullable=True)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    product = relationship("Product", back_populates="images")

    def to_dict(self):
        return {
            "id":         self.id,
            "product_id": self.product_id,
            "image_url":  self.image_url,
            "status":     self.status,
        }
