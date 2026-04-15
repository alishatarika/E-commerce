from typing import Optional
from fastapi import HTTPException
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
from models.user import User
from models.otpmodel import OTP
from schemas.registrationSchema import RegisterSchema
from utils.hashing import hash_password, verify_password
from utils.otp_utils import generate_otp, send_otp_email  



def _expire_old_otps(db: Session, email: str) -> None:
    db.query(OTP).filter(
        OTP.email       == email,
        OTP.deleted_at.is_(None),
        OTP.is_verified == False,
    ).update(
        {"deleted_at": datetime.now(timezone.utc)},
        synchronize_session="fetch",
    )


def _get_valid_otp(db: Session, email: str, code: str) -> OTP:
    otp = db.query(OTP).filter(
        OTP.email       == email,
        OTP.otp_code    == code,
        OTP.is_verified == False,
        OTP.deleted_at.is_(None),
        OTP.expires_at  >  datetime.now(timezone.utc),
    ).order_by(OTP.created_at.desc()).first()

    if not otp:
        raise HTTPException(
            status_code=400,
            detail="Invalid or expired OTP. Please request a new one.",
        )
    return otp


def _issue_otp(db: Session, user: User) -> str:
    """Expire old OTPs, create a new one, flush (no commit). Returns the code."""
    _expire_old_otps(db, user.email)
    code = generate_otp()
    db.add(OTP(
        user_id     = user.id,
        email       = user.email,
        otp_code    = code,
        is_verified = False,
        expires_at  = datetime.now(timezone.utc) + timedelta(minutes=10),
    ))
    return code



def register_user_service(db: Session, data: RegisterSchema) -> dict:
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(status_code=400, detail="Username already taken.")
    if db.query(User).filter(User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email already registered.")

    try:
        user = User(
            username    = data.username,
            email       = data.email,
            password    = hash_password(data.password),
            phonenumber = getattr(data, "phonenumber", None),
            is_verified = False,
            status      = True,
        )
        db.add(user)
        db.flush()          
        code = _issue_otp(db, user)
        db.commit()
        db.refresh(user)

        try:
            send_otp_email(user.email, code)
        except Exception as e:
            print("Email send error (non-fatal):", e)

        return {
            "message": "Account created. A 6-digit OTP has been sent to your email. "
                       "Please verify to activate your account.",
            "email": user.email,
        }

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as e:
        db.rollback()
        print("DB error during registration:", e)
        raise HTTPException(status_code=500, detail="Database error during registration.")


def verify_otp_service(db: Session, email: str, otp_code: str) -> dict:
    from utils.jwt_handler import create_access_token

    user = db.query(User).filter(
        User.email      == email,
        User.deleted_at.is_(None),
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="Account is already verified. Please log in.")

    otp = _get_valid_otp(db, email, otp_code)

    try:
        otp.is_verified  = True
        otp.deleted_at   = datetime.now(timezone.utc)
        user.is_verified = True
        user.status      = True
        user.updated_at  = datetime.now(timezone.utc)

        db.commit()
        db.refresh(user)
        db.refresh(otp)

        token = create_access_token({"user_id": user.id})
        return {
            "message":      "Email verified successfully. You are now logged in.",
            "access_token": token,
            "token_type":   "bearer",
            "user":         user.to_dict(),
        }

    except SQLAlchemyError as e:
        db.rollback()
        print("DB error during OTP verification:", e)
        raise HTTPException(status_code=500, detail="Database error during verification.")


def resend_otp_service(db: Session, email: str) -> dict:
    user = db.query(User).filter(
        User.email      == email,
        User.deleted_at.is_(None),
    ).first()

    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")
    if user.is_verified:
        raise HTTPException(status_code=400, detail="Account is already verified. Please log in.")

    try:
        code = _issue_otp(db, user)
        db.commit()

        try:
            send_otp_email(email, code)
        except Exception as e:
            print("Email send error (non-fatal):", e)

        return {"message": "A new OTP has been sent to your email."}

    except HTTPException:
        db.rollback()
        raise
    except SQLAlchemyError as e:
        db.rollback()
        print("DB error during OTP resend:", e)
        raise HTTPException(status_code=500, detail="Database error while resending OTP.")


def authenticate_user(db: Session, identifier: str, password: str) -> Optional[User]:
    try:
        user = db.query(User).filter(
            (User.username == identifier) | (User.email == identifier),
            User.deleted_at.is_(None),
        ).first()
    except SQLAlchemyError as e:
        print("DB error during login:", e)
        raise HTTPException(status_code=500, detail="Database error during authentication.")

    if not user:
        return None

    try:
        if not verify_password(password, user.password):
            return None
    except Exception as e:
        print("Password verify error:", e)
        raise HTTPException(status_code=500, detail="Authentication error.")

    if not user.is_verified:
        try:
            code = _issue_otp(db, user)
            db.commit()
            send_otp_email(user.email, code)
        except Exception as e:
            print("Auto-resend OTP error (non-fatal):", e)
            db.rollback()

        raise HTTPException(
            status_code=403,
            detail="Account not verified. A new OTP has been sent to your email.",
        )

    if not user.status:
        raise HTTPException(status_code=403, detail="Your account has been deactivated.")

    return user



def forgot_password_service(db: Session, email: str) -> dict:
    user = db.query(User).filter(
        User.email       == email,
        User.deleted_at.is_(None),
        User.is_verified == True,
    ).first()

    if not user:
        return {"message": "If that email exists, a reset OTP has been sent."}

    try:
        code = _issue_otp(db, user)
        db.commit()

        try:
            send_otp_email(email, code)
        except Exception as e:
            print("Email send error (non-fatal):", e)

    except SQLAlchemyError as e:
        db.rollback()
        print("DB error during forgot password:", e)
        raise HTTPException(status_code=500, detail="Database error.")

    return {"message": "If that email exists, a reset OTP has been sent."}


def reset_password_service(
    db: Session,
    email: str,
    otp_code: str,
    new_password: str,
    confirm_password: str,
) -> dict:
    if new_password != confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    user = db.query(User).filter(
        User.email      == email,
        User.deleted_at.is_(None),
    ).first()
    if not user:
        raise HTTPException(status_code=404, detail="No account found with this email.")

    otp = _get_valid_otp(db, email, otp_code)

    try:
        otp.is_verified = True
        otp.deleted_at  = datetime.now(timezone.utc)
        user.password   = hash_password(new_password)
        user.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(user)
        return {"message": "Password reset successfully. You can now log in."}

    except SQLAlchemyError as e:
        db.rollback()
        print("DB error during password reset:", e)
        raise HTTPException(status_code=500, detail="Database error during password reset.")