from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session
from pydantic import BaseModel
from fastapi import Response 
from database.connection import get_db
from services.auth_service import (
    authenticate_user,
    register_user_service,
    verify_otp_service,
    resend_otp_service,
)
from schemas.registrationSchema import RegisterSchema
from schemas.login import LoginSchema
from utils.jwt_handler import create_access_token
from middleware.auth import get_current_user


router = APIRouter(prefix="/auth", tags=["Auth"])


# ── Pydantic bodies for OTP endpoints ─────────────────────────────────────────

class OtpVerifyRequest(BaseModel):
    email: str
    otp:   str


class OtpResendRequest(BaseModel):
    email: str


# ── Login ──────────────────────────────────────────────────────────────────────

@router.post("/login")
def login(data: LoginSchema, db: Session = Depends(get_db)):
    if not data.identifier or not data.identifier.strip():
        raise HTTPException(status_code=422, detail="Username or email is required")

    if not data.password or len(data.password) < 6:
        raise HTTPException(status_code=422, detail="Password must be at least 6 characters")

    user = authenticate_user(db, data.identifier.strip(), data.password)

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username/email or password",
        )

    if not user.status:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated",
        )

    token = create_access_token({"user_id": user.id}, remember=data.remember)

    return {
        "access_token": token,
        "token_type":   "bearer",
        "user":         user.to_dict(),
    }


# ── Register ───────────────────────────────────────────────────────────────────

@router.post("/register", status_code=201)
def register(user_data: RegisterSchema, db: Session = Depends(get_db)):
    result = register_user_service(db, user_data)
    return result


# ── Verify OTP (activate account) ─────────────────────────────────────────────

@router.post("/verify-otp")
def verify_otp_endpoint(data: OtpVerifyRequest, db: Session = Depends(get_db)):
    result = verify_otp_service(db, data.email.strip().lower(), data.otp.strip())
    return result


# ── Resend OTP ─────────────────────────────────────────────────────────────────

@router.post("/resend-otp")
def resend_otp_endpoint(data: OtpResendRequest, db: Session = Depends(get_db)):
    return resend_otp_service(db, data.email.strip().lower())


@router.post("/logout")
def logoutUser(response: Response):
    response.delete_cookie(
        key="access_token",
        path="/",          
        httponly=True,     
        secure=True,       
        samesite="lax"     
    )

    response.delete_cookie(
        key="user",
        path="/",
        httponly=True,
        secure=True,
        samesite="lax"
    )

    return {
        "message": "Successfully logged out"
    }