from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from database import get_db
from models import Note
from schemas import NoteCreate, NoteUpdate, NoteListItem, NoteDetail
from auth import require_auth
from crypto import encrypt, decrypt

router = APIRouter(prefix="/api/notes", tags=["notes"])

_NO_CACHE = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
}


@router.get("", response_model=list[NoteListItem])
def list_notes(db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    return db.query(Note).order_by(Note.project, Note.title).all()


@router.post("", response_model=NoteListItem, status_code=201)
def create_note(payload: NoteCreate, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    note = Note(
        project=payload.project,
        title=payload.title,
        body_enc=encrypt(payload.body, fernet_key),
    )
    db.add(note)
    db.commit()
    db.refresh(note)
    return note


@router.get("/{note_id}", response_model=NoteDetail)
def get_note(note_id: int, response: Response, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    for k, v in _NO_CACHE.items():
        response.headers[k] = v
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Not found")
    return NoteDetail(
        id=note.id,
        project=note.project,
        title=note.title,
        body=decrypt(note.body_enc, fernet_key),
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


@router.put("/{note_id}", response_model=NoteListItem)
def update_note(note_id: int, payload: NoteUpdate, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Not found")
    if payload.project is not None:
        note.project = payload.project
    if payload.title is not None:
        note.title = payload.title
    if payload.body is not None:
        note.body_enc = encrypt(payload.body, fernet_key)
    note.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(note)
    return note


@router.delete("/{note_id}", status_code=204)
def delete_note(note_id: int, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    note = db.query(Note).filter(Note.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(note)
    db.commit()
