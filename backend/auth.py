import os
from datetime import datetime, timedelta, timezone

import bcrypt
from jose import JWTError, jwt
from fastapi import Cookie, HTTPException, status, Depends
from sqlalchemy.orm import Session

from database import get_db
from models import VaultConfig
from crypto import derive_fernet_key

_SECRET_KEY = os.environ.get("JWT_SECRET", "change-me-in-production-use-a-long-random-string")
_ALGORITHM = "HS256"
_TOKEN_EXPIRE_HOURS = 8


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt(rounds=12)).decode()


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode(), hashed.encode())


def create_jwt(master_password: str, salt: str) -> str:
    # Store the master password in the JWT so we can re-derive the Fernet key per request.
    # The JWT is signed + the cookie is httpOnly — the password is never exposed to JS.
    expire = datetime.now(timezone.utc) + timedelta(hours=_TOKEN_EXPIRE_HOURS)
    return jwt.encode(
        {"mp": master_password, "salt": salt, "exp": expire},
        _SECRET_KEY,
        algorithm=_ALGORITHM,
    )


def _decode_jwt(token: str) -> dict:
    try:
        return jwt.decode(token, _SECRET_KEY, algorithms=[_ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired")


def get_fernet_key(
    vault_token: str | None = Cookie(default=None),
) -> bytes:
    if not vault_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = _decode_jwt(vault_token)
    master_password: str = payload.get("mp", "")
    salt: str = payload.get("salt", "")
    if not master_password or not salt:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid session")
    return derive_fernet_key(master_password, salt)


def require_auth(fernet_key: bytes = Depends(get_fernet_key)) -> bytes:
    return fernet_key
