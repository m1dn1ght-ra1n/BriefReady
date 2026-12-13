import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.core.rate_limit import login_rate_limiter
from app.database.session import Base, get_db
from app.main import create_app


@pytest.fixture()
def test_settings() -> Settings:
    return Settings(
        SECRET_KEY="test-secret-key-for-pytest-suite-only-1234567890",
        DEMO_USERNAME="briefready_demo",
        DEMO_PASSWORD="BriefReady@123",
        DATABASE_URL="sqlite:///:memory:",
        AI_PROVIDER="gemini",
        GEMINI_API_KEY="test-dummy-key",
    )


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session, test_settings):
    login_rate_limiter._attempts.clear()
    app = create_app()

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings

    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def auth_headers(client):
    res = client.post(
        "/api/auth/login",
        json={"username": "briefready_demo", "password": "BriefReady@123"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
