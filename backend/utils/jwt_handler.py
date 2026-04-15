from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import jwt, JWTError

SECRET_KEY = "Hello"
ALGORITHM  = "HS256"

DEFAULT_EXPIRE_MINUTES  = 60 * 2
REMEMBER_EXPIRE_MINUTES = 60 * 24 * 7


def create_access_token(data: dict, remember: bool = False) :
    to_encode = data.copy()
    expire    = datetime.now(timezone.utc) + timedelta( 
        minutes=REMEMBER_EXPIRE_MINUTES if remember else DEFAULT_EXPIRE_MINUTES
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) : 
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        return payload
    except JWTError:
        return None