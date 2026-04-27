import io
import os
import shutil
import sqlite3
import tempfile
from datetime import datetime, timezone

import boto3
from botocore.exceptions import BotoCoreError, ClientError
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse

from auth import require_auth

router = APIRouter(prefix="/api/backup", tags=["backup"])

_DB_PATH = os.environ.get("DB_PATH", "/data/vault.db")
_S3_BUCKET = os.environ.get("S3_BUCKET", "")
_AWS_REGION = os.environ.get("AWS_REGION", "us-east-1")
_BACKUP_SECRET = os.environ.get("BACKUP_SECRET", "")

_NO_CACHE = {
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
}


def _s3_client():
    return boto3.client("s3", region_name=_AWS_REGION)


def _s3_key() -> str:
    ts = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H-%M-%S")
    return f"backups/vault-{ts}.db"


@router.post("/s3")
def push_to_s3(_: bytes = Depends(require_auth)):
    if not _S3_BUCKET:
        raise HTTPException(status_code=503, detail="S3 not configured")
    key = _s3_key()
    try:
        _s3_client().upload_file(_DB_PATH, _S3_BUCKET, key)
    except (BotoCoreError, ClientError) as exc:
        raise HTTPException(status_code=502, detail=f"S3 upload failed: {type(exc).__name__}")
    return {"key": key, "bucket": _S3_BUCKET}


@router.get("/s3/list")
def list_s3_backups(_: bytes = Depends(require_auth)):
    if not _S3_BUCKET:
        raise HTTPException(status_code=503, detail="S3 not configured")
    try:
        resp = _s3_client().list_objects_v2(Bucket=_S3_BUCKET, Prefix="backups/")
    except (BotoCoreError, ClientError) as exc:
        raise HTTPException(status_code=502, detail=f"S3 list failed: {type(exc).__name__}")
    items = resp.get("Contents", [])
    return [
        {"key": obj["Key"], "size": obj["Size"], "last_modified": obj["LastModified"].isoformat()}
        for obj in sorted(items, key=lambda x: x["LastModified"], reverse=True)
    ]


@router.post("/s3/restore")
def restore_from_s3(key: str = Query(...), _: bytes = Depends(require_auth)):
    if not _S3_BUCKET:
        raise HTTPException(status_code=503, detail="S3 not configured")
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=".db") as tmp:
            tmp_path = tmp.name
        _s3_client().download_file(_S3_BUCKET, key, tmp_path)
        # Validate it's a valid SQLite file before replacing
        conn = sqlite3.connect(tmp_path)
        conn.execute("SELECT name FROM sqlite_master LIMIT 1")
        conn.close()
        shutil.move(tmp_path, _DB_PATH)
    except (BotoCoreError, ClientError) as exc:
        raise HTTPException(status_code=502, detail=f"S3 download failed: {type(exc).__name__}")
    except sqlite3.DatabaseError:
        os.unlink(tmp_path)
        raise HTTPException(status_code=400, detail="Downloaded file is not a valid SQLite database")
    return {"message": "Restore complete. Please re-login."}


# Hidden endpoint — protected by BACKUP_SECRET query param, not JWT
@router.get("/download")
def download_local(token: str = Query(...)):
    if not _BACKUP_SECRET or token != _BACKUP_SECRET:
        raise HTTPException(status_code=403, detail="Forbidden")
    with open(_DB_PATH, "rb") as f:
        data = f.read()
    headers = {**_NO_CACHE, "Content-Disposition": "attachment; filename=vault.db"}
    return StreamingResponse(io.BytesIO(data), media_type="application/octet-stream", headers=headers)
