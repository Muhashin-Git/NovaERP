from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1 import auth, dashboard, ws
from app.core.config import settings
from app.core.database import Base, engine
from app.models import ENTERPRISE_TABLES, live_chat as live_chat_models
from app.modules.user_access_control.services.bootstrap import install_database_objects
from app.modules import (
    ai_copilot_router,
    integrations_router,
    live_chat_router,
    material_management_router,
    pos_router,
    procurement_router,
    user_access_control_router,
    vendor_portal_router,
)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[
                live_chat_models.ChatRoom.__table__,
                live_chat_models.ChatRoomMember.__table__,
                live_chat_models.ChatMessage.__table__,
                *ENTERPRISE_TABLES,
            ],
            checkfirst=True,
        )
        install_database_objects(engine)
    except Exception:
        # Non-fatal if DB is momentarily waking up; init_db handles full provisioning
        pass
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version="1.0.0",
    description="NovaERP backend with Hardened Email OTP, Trusted-Device Auth & Real-Time WebSocket Hub.",
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["X-Permitted-Cross-Domain-Policies"] = "none"
    path = request.url.path
    if "/user-access-control/avatars/" in path:
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
    else:
        response.headers["Cross-Origin-Resource-Policy"] = "same-site"

    if not (path.startswith("/docs") or path.startswith("/redoc") or path.startswith("/openapi")):
        if "Content-Security-Policy" not in response.headers:
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

    if path.startswith(f"{settings.API_V1_PREFIX}/auth") or path.startswith(
        f"{settings.API_V1_PREFIX}/ws/ticket"
    ):
        response.headers["Cache-Control"] = "no-store, max-age=0"
        response.headers["Pragma"] = "no-cache"
    elif path.startswith(f"{settings.API_V1_PREFIX}/chat") and "/attachments/" not in path:
        response.headers["Cache-Control"] = "no-store, max-age=0"

    if settings.APP_ENV == "production":
        response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
    return response


app.include_router(auth.router, prefix=settings.API_V1_PREFIX)
app.include_router(dashboard.router, prefix=settings.API_V1_PREFIX)
app.include_router(ws.router, prefix=settings.API_V1_PREFIX)
app.include_router(live_chat_router, prefix=settings.API_V1_PREFIX)
app.include_router(material_management_router, prefix=settings.API_V1_PREFIX)
app.include_router(procurement_router, prefix=settings.API_V1_PREFIX)
app.include_router(user_access_control_router, prefix=settings.API_V1_PREFIX)
app.include_router(ai_copilot_router, prefix=settings.API_V1_PREFIX)
app.include_router(pos_router, prefix=settings.API_V1_PREFIX)
app.include_router(integrations_router, prefix=settings.API_V1_PREFIX)
app.include_router(vendor_portal_router, prefix=settings.API_V1_PREFIX)


@app.get("/")
def root():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "health": "/health",
        "api_prefix": settings.API_V1_PREFIX,
    }


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}
