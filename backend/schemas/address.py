from pydantic import BaseModel, validator
from typing import Optional
import re


def _validate_zip(v: str) -> str:
    v = v.strip()
    if not v:
        raise ValueError("Postal code is required.")
    if not re.fullmatch(r"\d{4,10}", v):
        raise ValueError("Postal code must contain numbers only (4–10 digits).")
    return v


class AddressCreateSchema(BaseModel):
    label:      str   = "home"
    street:     str
    city:       str
    state:      str
    zip_code:   str
    country:    str   = "India"
    is_default: bool  = False

    full_name:  Optional[str] = None
    phone:      Optional[str] = None
    email:      Optional[str] = None

    @validator("label")
    def label_valid(cls, v):
        allowed = {"home", "work", "other"}
        v = v.strip().lower()
        if v not in allowed:
            raise ValueError(f"Label must be one of: {', '.join(sorted(allowed))}")
        return v

    @validator("street", "city", "state", "country", pre=True)
    def not_empty(cls, v):
        if not str(v).strip():
            raise ValueError("This field is required.")
        return v.strip()

    @validator("zip_code")
    def zip_numeric(cls, v):
        return _validate_zip(v)

    @validator("full_name", pre=True, always=True)
    def clean_full_name(cls, v):
        return v.strip() if v else None

    @validator("phone", pre=True, always=True)
    def clean_phone(cls, v):
        return v.strip() if v else None

    @validator("email", pre=True, always=True)
    def clean_email(cls, v):
        return v.strip().lower() if v else None


class AddressUpdateSchema(BaseModel):
    label:      Optional[str]  = None
    street:     Optional[str]  = None
    city:       Optional[str]  = None
    state:      Optional[str]  = None
    zip_code:   Optional[str]  = None
    country:    Optional[str]  = None
    is_default: Optional[bool] = None

    # Contact fields are also updatable
    full_name:  Optional[str] = None
    phone:      Optional[str] = None
    email:      Optional[str] = None

    @validator("label")
    def label_valid(cls, v):
        if v is None:
            return v
        allowed = {"home", "work", "other"}
        v = v.strip().lower()
        if v not in allowed:
            raise ValueError(f"Label must be one of: {', '.join(sorted(allowed))}")
        return v

    @validator("zip_code")
    def zip_numeric(cls, v):
        if v is None:
            return v
        return _validate_zip(v)