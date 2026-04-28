from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, DateTime, LargeBinary
from database import Base


class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False, unique=True)
    description = Column(String, nullable=False, default="")
    repo_urls = Column(String, nullable=False, default="[]")  # JSON: [{label, url}, ...]
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class VaultConfig(Base):
    __tablename__ = "vault_config"
    id = Column(Integer, primary_key=True, default=1)
    password_hash = Column(String, nullable=False)
    salt = Column(String, nullable=False)


class Password(Base):
    __tablename__ = "passwords"
    id = Column(Integer, primary_key=True, autoincrement=True)
    project = Column(String, nullable=False, default="")
    title = Column(String, nullable=False)
    username = Column(String, nullable=False, default="")
    password_enc = Column(String, nullable=False)
    url = Column(String, nullable=False, default="")
    notes_enc = Column(String, nullable=False, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class SecretFile(Base):
    __tablename__ = "secret_files"
    id = Column(Integer, primary_key=True, autoincrement=True)
    project = Column(String, nullable=False, default="")
    environment = Column(String, nullable=False, default="")
    app_type = Column(String, nullable=False, default="")   # frontend | backend | app | api | worker | other
    file_type = Column(String, nullable=False)              # "env" or "pem"
    filename = Column(String, nullable=False)
    content_enc = Column(LargeBinary, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))


class Note(Base):
    __tablename__ = "notes"
    id = Column(Integer, primary_key=True, autoincrement=True)
    project = Column(String, nullable=False, default="")
    title = Column(String, nullable=False)
    body_enc = Column(String, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
