import re
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from database.connection import get_db
from models.user import User
from models.otpmodel import OTP
from utils.otp_utils import generate_otp, send_otp_email
from utils.hashing import hash_password
from schemas.forgetPassword import ForgotPasswordRequest, VerifyForgotOtpRequest, ResetPasswordRequest
from datetime import datetime, timedelta, timezone

router = APIRouter()


# ── Password validation ───────────────────────────────────────────────────────

def validate_password(password: str):
    if len(password) < 6:
        raise HTTPException(status_code=400, detail="Minimum 6 characters required.")
    if not re.search(r"[a-z]", password):
        raise HTTPException(status_code=400, detail="Must contain a lowercase letter.")
    if not re.search(r"[A-Z]", password):
        raise HTTPException(status_code=400, detail="Must contain an uppercase letter.")
    if not re.search(r"\d", password):
        raise HTTPException(status_code=400, detail="Must contain a number.")
    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
        raise HTTPException(status_code=400, detail="Must contain a special character.")


# ── Shared helper: clear old OTPs and create exactly one new one ──────────────
def _replace_otp(db: Session, user: User) -> str:
    db.query(OTP).filter(OTP.email == user.email).delete(synchronize_session="fetch")
    code = generate_otp()
    db.add(OTP(
        user_id     = user.id,        # ✅ add this
        email       = user.email,
        otp_code    = code,
        is_verified = False,
        expires_at  = datetime.now(timezone.utc) + timedelta(minutes=10),
    ))
    db.commit()
    return code


# ── Step 1: Send OTP ──────────────────────────────────────────────────────────
@router.post("/forgot-password")
def forgot_password(data: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    user = db.query(User).filter(func.lower(User.email) == email).first()

    if not user or user.deleted_at is not None:
        raise HTTPException(status_code=404, detail="No account found with this email address.")

    if not user.status:
        raise HTTPException(status_code=403, detail="Your account is inactive. Please contact support.")

    code = _replace_otp(db, user)
    try:
        send_otp_email(user.email, code)
    except Exception as e:
        print("Email send error (non-fatal):", e)

    return {"message": "OTP sent successfully."}


# ── Step 2: Verify OTP ────────────────────────────────────────────────────────

@router.post("/verify-forgot-otp")
def verify_forgot_otp(data: VerifyForgotOtpRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    record = db.query(OTP).filter(
        OTP.email       == email,
        OTP.is_verified == False,
    ).order_by(OTP.created_at.desc()).first()

    if not record:
        raise HTTPException(status_code=400, detail="No OTP found. Please request a new one.")

    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if datetime.now(timezone.utc) > expires_at:
        db.delete(record)
        db.commit()
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new one.")

    if record.otp_code != data.otp.strip():
        raise HTTPException(status_code=400, detail="Invalid OTP. Please try again.")

    record.is_verified = True
    db.commit()
    return {"message": "OTP verified successfully."}


# ── Step 3: Reset Password ────────────────────────────────────────────────────

@router.post("/reset-password")
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = data.email.strip().lower()

    if data.new_password != data.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    validate_password(data.new_password)

    # Require a verified OTP record to exist
    verified_record = db.query(OTP).filter(
        OTP.email       == email,
        OTP.is_verified == True,
    ).first()
    if not verified_record:
        raise HTTPException(status_code=400, detail="OTP not verified. Please complete verification first.")

    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    user.password   = hash_password(data.new_password)
    user.updated_at = datetime.now(timezone.utc)

    # Clean up all OTP rows now that reset is complete
    db.query(OTP).filter(OTP.email == email).delete(synchronize_session="fetch")
    db.commit()

    return {"message": "Password reset successful."}