from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from database import get_db
from models import Password
from schemas import PasswordCreate, PasswordUpdate, PasswordListItem, PasswordReveal
from auth import require_auth
from crypto import encrypt, decrypt

router = APIRouter(prefix="/api/passwords", tags=["passwords"])

_NO_CACHE = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
}


@router.get("", response_model=list[PasswordListItem])
def list_passwords(db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    return db.query(Password).order_by(Password.project, Password.title).all()


@router.post("", response_model=PasswordListItem, status_code=201)
def create_password(payload: PasswordCreate, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    entry = Password(
        project=payload.project,
        title=payload.title,
        username=payload.username,
        password_enc=encrypt(payload.password.get_secret_value(), fernet_key),
        url=payload.url,
        notes_enc=encrypt(payload.notes, fernet_key) if payload.notes else "",
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/{entry_id}/reveal", response_model=PasswordReveal)
def reveal_password(entry_id: int, response: Response, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    for key, val in _NO_CACHE.items():
        response.headers[key] = val
    response.headers["X-Content-Type-Options"] = "nosniff"
    entry = db.query(Password).filter(Password.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Not found")
    return PasswordReveal(
        password=decrypt(entry.password_enc, fernet_key),
        notes=decrypt(entry.notes_enc, fernet_key) if entry.notes_enc else "",
    )


@router.put("/{entry_id}", response_model=PasswordListItem)
def update_password(entry_id: int, payload: PasswordUpdate, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    entry = db.query(Password).filter(Password.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Not found")
    if payload.project is not None:
        entry.project = payload.project
    if payload.title is not None:
        entry.title = payload.title
    if payload.username is not None:
        entry.username = payload.username
    if payload.password is not None:
        entry.password_enc = encrypt(payload.password.get_secret_value(), fernet_key)
    if payload.url is not None:
        entry.url = payload.url
    if payload.notes is not None:
        entry.notes_enc = encrypt(payload.notes, fernet_key)
    entry.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{entry_id}", status_code=204)
def delete_password(entry_id: int, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    entry = db.query(Password).filter(Password.id == entry_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(entry)
    db.commit()
