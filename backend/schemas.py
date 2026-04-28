from datetime import datetime
from pydantic import BaseModel, SecretStr


# Auth
class SetupRequest(BaseModel):
    master_password: SecretStr


class LoginRequest(BaseModel):
    master_password: SecretStr


class StatusResponse(BaseModel):
    configured: bool


# Passwords
class PasswordCreate(BaseModel):
    project: str = ""
    title: str
    username: str = ""
    password: SecretStr
    url: str = ""
    notes: str = ""


class PasswordUpdate(BaseModel):
    project: str | None = None
    title: str | None = None
    username: str | None = None
    password: SecretStr | None = None
    url: str | None = None
    notes: str | None = None


class PasswordListItem(BaseModel):
    id: int
    project: str
    title: str
    username: str
    url: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PasswordReveal(BaseModel):
    password: str
    notes: str


# Files
class FileListItem(BaseModel):
    id: int
    project: str
    environment: str
    app_type: str = ""
    file_type: str
    filename: str
    created_at: datetime

    model_config = {"from_attributes": True}


# Notes
class NoteCreate(BaseModel):
    project: str = ""
    title: str
    body: str


class NoteUpdate(BaseModel):
    project: str | None = None
    title: str | None = None
    body: str | None = None


class NoteListItem(BaseModel):
    id: int
    project: str
    title: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class NoteDetail(BaseModel):
    id: int
    project: str
    title: str
    body: str
    created_at: datetime
    updated_at: datetime
