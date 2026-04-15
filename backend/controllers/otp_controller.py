from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from database.connection import get_db
from models.user import User
from models.otpmodel import OTP
from utils.jwt_handler import create_access_token
from utils.otp_utils import generate_otp, send_otp_email

router = APIRouter()


class OtpVerifyRequest(BaseModel):
    email: str
    otp:   str


class OtpResendRequest(BaseModel):
    email: str


def _replace_otp(db: Session, email: str) -> str:
    """
    Hard-delete ALL existing OTP rows for this email then insert exactly one
    new row. Calling save_otp() without cleanup stacks rows and causes
    multiple emails on every subsequent resend request.
    """
    db.query(OTP).filter(OTP.email == email).delete(synchronize_session="fetch")
    code = generate_otp()
    db.add(OTP(
        email       = email,
        otp_code    = code,
        is_verified = False,
        expires_at  = datetime.now(timezone.utc) + timedelta(minutes=10),
    ))
    db.commit()
    return code


@router.post("/verify-otp")
def verify_otp_endpoint(data: OtpVerifyRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")

    # Only look at the most-recent unverified OTP row
    record = db.query(OTP).filter(
        OTP.email       == data.email,
        OTP.is_verified == False,
    ).order_by(OTP.created_at.desc()).first()

    if not record:
        if user.is_verified:
            token = create_access_token({"user_id": user.id})
            return JSONResponse(
                status_code=200,
                content={"message": "Email already verified.", "user": user.to_dict()},
            )
        raise HTTPException(
            status_code=400,
            detail="No active OTP found. Please request a new one.",
        )

    expires_at = record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    if datetime.now(timezone.utc) > expires_at:
        db.delete(record)
        db.commit()
        raise HTTPException(status_code=400, detail="OTP has expired. Please request a new one.")

    if record.otp_code != data.otp:
        raise HTTPException(status_code=400, detail="Invalid OTP. Please try again.")

    user.status      = True
    user.is_verified = True
    db.delete(record)
    db.commit()

    token = create_access_token({"user_id": user.id})
    return JSONResponse(
        status_code=200,
        content={"message": "Email verified successfully.", "user": user.to_dict()},
    )


@router.post("/resend-otp")
def resend_otp(data: OtpResendRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == data.email).first()
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="This email is already verified.")
    code = _replace_otp(db, data.email)
    try:
        send_otp_email(data.email, code)
    except Exception as e:
        print("Email send error (non-fatal):", e)

    return {"message": "A new OTP has been sent to your email."}