from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.database.session import init_db
from app.routes.analysis import router as analysis_router
from app.routes.auth import router as auth_router
from app.routes.briefs import router as briefs_router
from app.routes.portal import public_portal_router, workspace_portal_router
from app.routes.questions import router as questions_router
from app.routes.requests import router as requests_router
from app.routes.requirements import router as requirements_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.APP_NAME,
        debug=settings.DEBUG,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def limit_request_body_size(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
                    return JSONResponse(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        content={"detail": "Request payload exceeds maximum allowed size."},
                    )
            except ValueError:
                pass
        return await call_next(request)

    @app.get("/", tags=["Health"])
    @app.get("/health", tags=["Health"])
    def health_check():
        return {"status": "ok", "service": settings.APP_NAME}

    api_prefix = settings.API_PREFIX.rstrip("/")
    app.include_router(auth_router, prefix=api_prefix)
    app.include_router(requests_router, prefix=api_prefix)
    app.include_router(analysis_router, prefix=api_prefix)
    app.include_router(questions_router, prefix=api_prefix)
    app.include_router(requirements_router, prefix=api_prefix)
    app.include_router(briefs_router, prefix=api_prefix)
    app.include_router(workspace_portal_router, prefix=api_prefix)
    app.include_router(public_portal_router, prefix=api_prefix)

    return app


app = create_app()
