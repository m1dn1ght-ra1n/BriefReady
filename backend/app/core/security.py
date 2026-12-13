import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Any, Dict

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.database.session import get_db

bearer_scheme = HTTPBearer(auto_error=False)


class TokenRevocationStore:
    """In-memory fast-path cache for logged-out JWT IDs (backed by DB RevokedToken)."""

    def __init__(self) -> None:
        self._revoked: dict[str, float] = {}
        self._lock = Lock()

    def revoke(self, jti: str, exp_timestamp: float) -> None:
        now = datetime.now(timezone.utc).timestamp()
        with self._lock:
            self._revoked = {k: v for k, v in self._revoked.items() if v > now}
            self._revoked[jti] = exp_timestamp

    def is_revoked(self, jti: str) -> bool:
        now = datetime.now(timezone.utc).timestamp()
        with self._lock:
            exp = self._revoked.get(jti)
            if exp is None:
                return False
            if exp <= now:
                self._revoked.pop(jti, None)
                return False
            return True


revocation_store = TokenRevocationStore()


def hash_password(password: str) -> str:
    """Hash a password with PBKDF2-HMAC-SHA256 and a random 16-byte salt."""
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 200_000)
    return f"pbkdf2_sha256$200000${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2-HMAC-SHA256 hash."""
    try:
        scheme, iter_str, salt, expected_hex = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        iterations = int(iter_str)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), iterations)
    return hmac.compare_digest(dk.hex(), expected_hex)


def ensure_demo_user(db: Session, settings: Settings):
    """Idempotently ensure the configured demo account exists in the database."""
    from app.models.entities import User

    existing = db.scalar(select(User).where(User.username == settings.DEMO_USERNAME))
    if existing is not None:
        return existing

    demo_user = User(
        username=settings.DEMO_USERNAME,
        email="demo@briefready.app",
        full_name="BriefReady Demo Workspace",
        password_hash=hash_password(settings.DEMO_PASSWORD),
        role="demo_user",
        is_active=True,
    )
    db.add(demo_user)
    db.commit()
    db.refresh(demo_user)
    return demo_user


def authenticate_demo_user(username: str, password: str, settings: Settings) -> bool:
    """Constant-time verification against configured demo credentials."""
    user_ok = hmac.compare_digest(username.encode("utf-8"), settings.DEMO_USERNAME.encode("utf-8"))
    pass_ok = hmac.compare_digest(password.encode("utf-8"), settings.DEMO_PASSWORD.encode("utf-8"))
    return user_ok and pass_ok


def create_access_token(
    subject: str,
    settings: Settings,
    user_id: str | None = None,
    role: str = "user",
) -> tuple[str, datetime]:
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload: Dict[str, Any] = {
        "sub": subject,
        "uid": user_id,
        "jti": str(uuid.uuid4()),
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
        "role": role,
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return token, expires_at


def revoke_token_persistently(db: Session, jti: str, exp_timestamp: float) -> None:
    from app.models.entities import RevokedToken

    revocation_store.revoke(jti=jti, exp_timestamp=exp_timestamp)
    existing = db.get(RevokedToken, jti)
    if existing is None:
        db.add(
            RevokedToken(
                jti=jti,
                expires_at=datetime.fromtimestamp(exp_timestamp, tz=timezone.utc),
            )
        )
        db.commit()


def decode_and_validate_token(token: str, settings: Settings, db: Session | None = None) -> Dict[str, Any]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    jti = payload.get("jti")
    if not jti or revocation_store.is_revoked(jti):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out or revoked.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if db is not None:
        from app.models.entities import RevokedToken

        if db.get(RevokedToken, jti) is not None:
            revocation_store.revoke(jti=jti, exp_timestamp=float(payload["exp"]))
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session has been logged out or revoked.",
                headers={"WWW-Authenticate": "Bearer"},
            )

    return payload


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    from app.models.entities import User

    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_and_validate_token(credentials.credentials, settings, db=db)
    username = payload["sub"]
    user_id = payload.get("uid")

    user: User | None = None
    if user_id:
        user = db.get(User, user_id)
    if user is None:
        user = db.scalar(select(User).where(User.username == username))
    if user is None and username == settings.DEMO_USERNAME:
        user = ensure_demo_user(db, settings)

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return {
        "user_id": user.id,
        "username": user.username,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "jti": payload["jti"],
        "exp": payload["exp"],
    }
