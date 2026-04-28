import os
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker

_DB_PATH = os.environ.get("DB_PATH", "/data/vault.db")
_ENGINE = create_engine(
    f"sqlite:///{_DB_PATH}",
    connect_args={"check_same_thread": False},
)


@event.listens_for(_ENGINE, "connect")
def _set_journal_mode(dbapi_conn, _):
    # Use DELETE journal mode — avoids leaving WAL/SHM files on disk
    dbapi_conn.execute("PRAGMA journal_mode=DELETE")
    dbapi_conn.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=_ENGINE)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _migrate(conn):
    """Add any missing columns that were introduced after initial schema creation."""
    migrations = [
        ("projects",     "repo_urls", "TEXT NOT NULL DEFAULT '[]'"),
        ("secret_files", "app_type",  "TEXT NOT NULL DEFAULT ''"),
    ]
    for table, column, definition in migrations:
        existing = [row[1] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()]
        if column not in existing:
            conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")
    conn.commit()


def init_db():
    from models import VaultConfig, Password, SecretFile, Note, Project  # noqa: F401
    Base.metadata.create_all(bind=_ENGINE)
    with _ENGINE.connect() as conn:
        _migrate(conn.connection.driver_connection)
