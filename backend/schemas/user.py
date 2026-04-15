from pydantic import BaseModel, field_validator, EmailStr
from typing import Optional


class UserUpdateSchema(BaseModel):
    username:    Optional[str] = None
    phonenumber: Optional[str] = None
    email:       Optional[EmailStr] = None

    @field_validator("username")
    @classmethod
    def username_not_empty(cls, v):
        if v is not None and len(v.strip()) < 3:
            raise ValueError("Username must be at least 3 characters")
        return v

    @field_validator("phonenumber")
    @classmethod
    def phonenumber_format(cls, v):
        if v is not None and v != "" and not v.lstrip("+").isdigit():
            raise ValueError("Phone number must contain only digits (and optional leading +)")
        return v


class ChangePasswordSchema(BaseModel):
    old_password:         str
    new_password:         str
    confirm_new_password: str
    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v):
        import re
        if len(v) < 6:
            raise ValueError("Password must be at least 6 characters")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain at least one uppercase letter")
        if not re.search(r"[a-z]", v):
            raise ValueError("Password must contain at least one lowercase letter")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain at least one number")
        if not re.search(r'[!@#$%^&*(),.?":{}|<>_\-\[\]=+;/`~\\]', v):
            raise ValueError("Password must contain at least one special character")
        return v