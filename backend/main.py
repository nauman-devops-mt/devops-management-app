import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from logging_filter import configure_logging
from database import init_db
from routers import auth, passwords, notes, envfiles, pemfiles, backup, projects

configure_logging()

app = FastAPI(title="DevVault", docs_url=None, redoc_url=None)  # disable Swagger in prod

_FRONTEND_ORIGIN = os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[_FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(passwords.router)
app.include_router(notes.router)
app.include_router(envfiles.router)
app.include_router(pemfiles.router)
app.include_router(backup.router)
app.include_router(projects.router)


@app.on_event("startup")
def on_startup():
    os.makedirs(os.path.dirname(os.environ.get("DB_PATH", "/data/vault.db")), exist_ok=True)
    init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}


# Security headers on every response
@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "clipboard-write=(self)"
    return response
