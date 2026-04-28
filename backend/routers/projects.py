import json
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import Project, SecretFile, Note, Password
from schemas import FileListItem, NoteListItem, PasswordListItem
from auth import require_auth

router = APIRouter(prefix="/api/projects", tags=["projects"])


class RepoUrl(BaseModel):
    label: str
    url: str


class ProjectCreate(BaseModel):
    name: str
    description: str = ""
    repo_urls: list[RepoUrl] = []


class ProjectUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    repo_urls: list[RepoUrl] | None = None


class ProjectOut(BaseModel):
    id: int
    name: str
    description: str
    repo_urls: list[RepoUrl]
    created_at: datetime

    model_config = {"from_attributes": True}


class ProjectDetail(BaseModel):
    id: int
    name: str
    description: str
    repo_urls: list[RepoUrl]
    created_at: datetime
    env_files: list[FileListItem]
    pem_files: list[FileListItem]
    notes: list[NoteListItem]
    passwords: list[PasswordListItem]


def _parse_repos(raw: str) -> list[RepoUrl]:
    try:
        return [RepoUrl(**r) for r in json.loads(raw or "[]")]
    except Exception:
        return []


def _project_out(p: Project) -> ProjectOut:
    return ProjectOut(
        id=p.id,
        name=p.name,
        description=p.description,
        repo_urls=_parse_repos(p.repo_urls),
        created_at=p.created_at,
    )


@router.get("", response_model=list[ProjectOut])
def list_projects(db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    return [_project_out(p) for p in db.query(Project).order_by(Project.name).all()]


@router.get("/{project_id}", response_model=ProjectDetail)
def get_project(project_id: int, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Not found")
    env_files = (
        db.query(SecretFile)
        .filter(SecretFile.project == project.name, SecretFile.file_type == "env")
        .order_by(SecretFile.environment, SecretFile.filename)
        .all()
    )
    pem_files = (
        db.query(SecretFile)
        .filter(SecretFile.project == project.name, SecretFile.file_type == "pem")
        .order_by(SecretFile.filename)
        .all()
    )
    notes = (
        db.query(Note)
        .filter(Note.project == project.name)
        .order_by(Note.updated_at.desc())
        .all()
    )
    passwords = (
        db.query(Password)
        .filter(Password.project == project.name)
        .order_by(Password.title)
        .all()
    )
    return ProjectDetail(
        id=project.id,
        name=project.name,
        description=project.description,
        repo_urls=_parse_repos(project.repo_urls),
        created_at=project.created_at,
        env_files=[FileListItem.model_validate(f) for f in env_files],
        pem_files=[FileListItem.model_validate(f) for f in pem_files],
        notes=[NoteListItem.model_validate(n) for n in notes],
        passwords=[PasswordListItem.model_validate(p) for p in passwords],
    )


@router.post("", response_model=ProjectOut, status_code=201)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    if db.query(Project).filter(Project.name == payload.name).first():
        raise HTTPException(status_code=409, detail="Project name already exists")
    project = Project(
        name=payload.name.strip(),
        description=payload.description.strip(),
        repo_urls=json.dumps([r.model_dump() for r in payload.repo_urls]),
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return _project_out(project)


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, payload: ProjectUpdate, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Not found")
    if payload.name is not None:
        existing = db.query(Project).filter(Project.name == payload.name, Project.id != project_id).first()
        if existing:
            raise HTTPException(status_code=409, detail="Project name already exists")
        project.name = payload.name.strip()
    if payload.description is not None:
        project.description = payload.description.strip()
    if payload.repo_urls is not None:
        project.repo_urls = json.dumps([r.model_dump() for r in payload.repo_urls])
    db.commit()
    db.refresh(project)
    return _project_out(project)


@router.delete("/{project_id}", status_code=204)
def delete_project(project_id: int, db: Session = Depends(get_db), _: bytes = Depends(require_auth)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(project)
    db.commit()
