import os
from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from database import get_db
from models import VaultConfig
from schemas import SetupRequest, LoginRequest, StatusResponse
from auth import hash_password, verify_password, create_jwt
from crypto import generate_salt

router = APIRouter(prefix="/api/auth", tags=["auth"])

_COOKIE_NAME = "vault_token"
_SECURE_COOKIE = os.environ.get("SECURE_COOKIE", "true").lower() != "false"


@router.get("/status", response_model=StatusResponse)
def vault_status(db: Session = Depends(get_db)):
    config = db.query(VaultConfig).first()
    return StatusResponse(configured=config is not None)


@router.post("/setup", status_code=status.HTTP_201_CREATED)
def setup_vault(payload: SetupRequest, response: Response, db: Session = Depends(get_db)):
    if db.query(VaultConfig).first():
        raise HTTPException(status_code=409, detail="Vault already configured")
    salt = generate_salt()
    config = VaultConfig(
        id=1,
        password_hash=hash_password(payload.master_password.get_secret_value()),
        salt=salt,
    )
    db.add(config)
    db.commit()
    token = create_jwt(payload.master_password.get_secret_value(), salt)
    response.set_cookie(
        key=_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=_SECURE_COOKIE,
        samesite="strict",
        max_age=8 * 3600,
    )
    return {"message": "Vault configured"}


@router.post("/login")
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
    config = db.query(VaultConfig).first()
    if not config:
        raise HTTPException(status_code=404, detail="Vault not configured")
    if not verify_password(payload.master_password.get_secret_value(), config.password_hash):
        raise HTTPException(status_code=401, detail="Invalid master password")
    token = create_jwt(payload.master_password.get_secret_value(), config.salt)
    response.set_cookie(
        key=_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=_SECURE_COOKIE,
        samesite="strict",
        max_age=8 * 3600,
    )
    return {"message": "Authenticated"}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(key=_COOKIE_NAME)
    return {"message": "Logged out"}
