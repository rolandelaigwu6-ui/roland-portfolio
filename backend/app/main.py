from contextlib import asynccontextmanager
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from starlette.exceptions import HTTPException

from app.api.admin import router as admin_router
from app.api.auth import router as auth_router
from app.api.public import router as public_router
from app.core.config import Settings


def create_app() -> FastAPI:
    settings = Settings()
    engine = create_engine(
        str(settings.database_url), pool_pre_ping=True, hide_parameters=True
    )

    @asynccontextmanager
    async def lifespan(_app):
        yield
        engine.dispose()

    production = settings.app_env == "production"
    app = FastAPI(
        title="RE API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url=None if production else "/docs",
        redoc_url=None if production else "/redoc",
        openapi_url=None if production else "/openapi.json",
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        request_id = uuid4().hex
        request.state.request_id = request_id
        content_length = request.headers.get("content-length")
        limit = (
            11 * 1024 * 1024
            if request.url.path == "/api/v1/admin/media/upload"
            or (
                request.url.path.startswith("/api/v1/admin/media/")
                and request.url.path.endswith("/replace")
            )
            else 512 * 1024
        )
        if (
            request.method in {"POST", "PUT", "PATCH"}
            and content_length
            and (
                not content_length.isdecimal()
                or len(content_length) > 12
                or int(content_length) > limit
            )
        ):
            response = JSONResponse(
                {"detail": "Request body is too large", "request_id": request_id},
                status_code=413,
            )
        else:
            response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=()"
        )
        if not request.url.path.startswith(("/docs", "/redoc")):
            response.headers["Content-Security-Policy"] = (
                "default-src 'none'; frame-ancestors 'none'; sandbox"
            )
        if production:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if request.url.path.startswith("/api/v1/admin") or request.method != "GET":
            response.headers["Cache-Control"] = "no-store, private"
        return response

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, error: RequestValidationError):
        fields = [
            {"location": item["loc"], "message": item["msg"]} for item in error.errors()
        ]
        return JSONResponse(
            {"detail": fields, "request_id": request.state.request_id}, status_code=422
        )

    @app.exception_handler(HTTPException)
    async def request_error(request: Request, error: HTTPException):
        return JSONResponse(
            {"detail": error.detail, "request_id": request.state.request_id},
            status_code=error.status_code,
            headers=error.headers,
        )

    @app.get("/api/v1/health")
    def health():
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError:
            return JSONResponse({"status": "unavailable"}, status_code=503)
        return {"status": "ok"}

    app.state.engine = engine
    app.state.settings = settings
    app.include_router(auth_router)
    app.include_router(admin_router)
    app.include_router(public_router)
    return app
