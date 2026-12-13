from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.rate_limit import enforce_login_rate_limit
from app.core.security import (
    authenticate_demo_user,
    bearer_scheme,
    create_access_token,
    ensure_demo_user,
    get_current_user,
    hash_password,
    revoke_token_persistently,
    verify_password,
)
from app.database.session import get_db
from app.models.entities import User
from app.schemas.auth import (
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    TokenResponse,
    UserSessionResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    username = payload.username.strip()
    email = payload.email.strip().lower() if payload.email else None

    if db.scalar(select(User).where(User.username == username)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username is already taken.",
        )

    if email and db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        username=username,
        email=email,
        full_name=(payload.full_name or "").strip() or None,
        password_hash=hash_password(payload.password),
        role="user",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token, expires_at = create_access_token(
        subject=user.username,
        settings=settings,
        user_id=user.id,
        role=user.role,
    )
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user_id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )


@router.post("/login", response_model=TokenResponse, dependencies=[Depends(enforce_login_rate_limit)])
def login(
    payload: LoginRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> TokenResponse:
    username = payload.username.strip()
    user = db.scalar(select(User).where(User.username == username))

    if user is None and authenticate_demo_user(username, payload.password, settings):
        user = ensure_demo_user(db, settings)
    elif user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is disabled.",
        )

    token, expires_at = create_access_token(
        subject=user.username,
        settings=settings,
        user_id=user.id,
        role=user.role,
    )
    return TokenResponse(
        access_token=token,
        expires_at=expires_at,
        user_id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
    )


@router.get("/me", response_model=UserSessionResponse)
def get_me(current_user: dict = Depends(get_current_user)) -> UserSessionResponse:
    return UserSessionResponse(
        user_id=current_user["user_id"],
        username=current_user["username"],
        email=current_user.get("email"),
        full_name=current_user.get("full_name"),
        role=current_user["role"],
        authenticated=True,
    )


@router.post("/logout", response_model=MessageResponse)
def logout(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
    _credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> MessageResponse:
    revoke_token_persistently(
        db=db,
        jti=current_user["jti"],
        exp_timestamp=float(current_user["exp"]),
    )
    return MessageResponse(message="Logged out successfully.")
