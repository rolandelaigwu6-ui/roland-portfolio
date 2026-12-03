from pydantic import EmailStr, Field

from app.schemas.content import Input


class LoginInput(Input):
    email: EmailStr
    password: str = Field(min_length=1, max_length=256)


class CodeInput(Input):
    code: str = Field(min_length=6, max_length=40)


class PasswordInput(Input):
    current_password: str = Field(min_length=1, max_length=256)
    new_password: str = Field(min_length=14, max_length=256)
