from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64, examples=["briefready_demo"])
    password: str = Field(..., min_length=6, max_length=128, examples=["BriefReady@123"])


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9_.-]+$")
    email: Optional[str] = Field(None, max_length=255)
    full_name: Optional[str] = Field(None, max_length=120)
    password: str = Field(..., min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    user_id: Optional[str] = None
    username: str
    email: Optional[str] = None
    full_name: Optional[str] = None
    role: str = "user"


class UserSessionResponse(BaseModel):
    user_id: Optional[str] = None
    username: str
    email: Optional[str] = None
    full_name: Optional[str] = None
    role: str
    authenticated: bool = True


class MessageResponse(BaseModel):
    message: str
