from datetime import datetime, timezone
from sqlalchemy.orm import Session
from models.otpmodel import OTP
from sqlalchemy.exc import SQLAlchemyError
from utils.otp import generate_otp


def verify_otp(db: Session, email: str, otp: str) -> bool:
    record = db.query(OTP).filter(OTP.email == email).first()
    if not record:
        return False
    
    
    current_time = datetime.now(timezone.utc)
    expires_at_aware = record.expires_at.replace(tzinfo=timezone.utc) if record.expires_at.tzinfo is None else record.expires_at

    if current_time > expires_at_aware:
        db.delete(record)
        db.commit()
        return False
        
    if record.otp_code != otp:
        return False
        
    record.is_verified = True
    db.commit()
    return True


def is_email_verified(db: Session, email: str) -> bool:
    record = db.query(OTP).filter(
        OTP.email == email,
        OTP.is_verified == True
    ).first()

    return record is not None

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
