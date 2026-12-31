"""Authentication API routes."""

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.user import UserResponse
from app.services.audit_service import log_activity
from app.services.auth_service import authenticate_user, register_doctor
from app.utils.dependencies import get_current_user
from app.utils.security import ACCESS_TOKEN_EXPIRE_MINUTES, create_access_token

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class DoctorRegisterRequest(BaseModel):
    """Public doctor registration payload (always creates a doctor role)."""

    full_name: str = Field(..., min_length=1, max_length=150)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    """JSON login payload for frontend clients."""

    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class TokenResponse(BaseModel):
    """JWT access token response."""

    access_token: str
    token_type: str = "bearer"
    expires_in_minutes: int = ACCESS_TOKEN_EXPIRE_MINUTES
    user: UserResponse


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: DoctorRegisterRequest, db: Session = Depends(get_db)):
    """Register a new doctor account. Admin creation is disabled on public signup."""
    return register_doctor(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticate with JSON email/password and return a JWT access token."""
    user = authenticate_user(db, email=payload.email, password=payload.password)
    token = create_access_token(subject=user.id, role=user.role.value)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.post("/token", response_model=TokenResponse)
def login_for_swagger(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    """OAuth2 form-compatible login endpoint used by Swagger UI Authorize button."""
    user = authenticate_user(db, email=form_data.username, password=form_data.password)
    token = create_access_token(subject=user.id, role=user.role.value)
    return TokenResponse(access_token=token, user=UserResponse.model_validate(user))


@router.get("/me", response_model=UserResponse)
def read_current_user(current_user: User = Depends(get_current_user)):
    """Return the currently authenticated user profile."""
    return current_user


@router.post("/logout")
def logout(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record logout event. Stateless JWT tokens must be discarded by the client."""
    log_activity(
        db,
        user_id=current_user.id,
        action="USER_LOGOUT",
        entity_type="user",
        entity_id=current_user.id,
        details="User requested logout (client should discard token)",
    )
    return {"message": "Logged out successfully. Please discard the access token on the client."}
