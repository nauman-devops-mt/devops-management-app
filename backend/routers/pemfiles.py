import io
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from database import get_db
from models import SecretFile
from schemas import FileListItem
from auth import require_auth
from crypto import encrypt_bytes, decrypt_bytes

router = APIRouter(prefix="/api/pemfiles", tags=["pemfiles"])

_NO_CACHE = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
}


@router.get("", response_model=list[FileListItem])
def list_pemfiles(db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    return (
        db.query(SecretFile)
        .filter(SecretFile.file_type == "pem")
        .order_by(SecretFile.project, SecretFile.app_type, SecretFile.environment, SecretFile.filename)
        .all()
    )


@router.post("", response_model=FileListItem, status_code=201)
async def upload_pemfile(
    project: str = Form(...),
    environment: str = Form(default=""),
    app_type: str = Form(default=""),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    fernet_key: bytes = Depends(require_auth),
):
    raw = await file.read()
    record = SecretFile(
        project=project,
        environment=environment,
        app_type=app_type,
        file_type="pem",
        filename=file.filename,
        content_enc=encrypt_bytes(raw, fernet_key),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/{file_id}/download")
def download_pemfile(file_id: int, db: Session = Depends(get_db), fernet_key: bytes = Depends(require_auth)):
    record = db.query(SecretFile).filter(SecretFile.id == file_id, SecretFile.file_type == "pem").first()
    if not record:
        raise HTTPException(status_code=404, detail="Not found")
    decrypted = decrypt_bytes(record.content_enc, fernet_key)
    headers = {**_NO_CACHE, "Content-Disposition": f'attachment; filename="{record.filename}"'}
    return StreamingResponse(io.BytesIO(decrypted), media_type="application/octet-stream", headers=headers)


@router.delete("/{file_id}", status_code=204)
def delete_pemfile(file_id: int, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    record = db.query(SecretFile).filter(SecretFile.id == file_id, SecretFile.file_type == "pem").first()
    if not record:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(record)
    db.commit()
