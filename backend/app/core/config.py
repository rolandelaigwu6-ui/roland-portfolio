from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit

from cryptography.fernet import Fernet
from pydantic import PostgresDsn, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env"),
        extra="ignore",
        env_ignore_empty=True,
        hide_input_in_errors=True,
    )

    app_env: Literal["development", "test", "production"] = "development"
    database_url: PostgresDsn

    public_origin: str = "http://localhost:3000"
    mfa_encryption_key: SecretStr | None = None
    media_inbox: Path = Path(__file__).resolve().parents[3] / "img"
    media_root: Path = Path("../media-data")
    media_provider: Literal["local", "cloudinary"] = "local"
    cloudinary_cloud_name: str | None = None
    cloudinary_api_key: str | None = None
    cloudinary_api_secret: SecretStr | None = None

    @model_validator(mode="after")
    def validate_runtime_configuration(self):
        origin = urlsplit(self.public_origin)
        if (
            origin.scheme not in {"http", "https"}
            or not origin.hostname
            or origin.username
            or origin.password
            or origin.path
            or origin.query
            or origin.fragment
        ):
            raise ValueError(
                "PUBLIC_ORIGIN must be an exact HTTP(S) origin with no path"
            )
        _ = origin.port
        if self.media_provider == "cloudinary" and not all(
            (
                self.cloudinary_cloud_name,
                self.cloudinary_api_key,
                self.cloudinary_api_secret,
            )
        ):
            raise ValueError(
                "Cloudinary credentials are required for Cloudinary media storage"
            )
        if self.mfa_encryption_key:
            try:
                Fernet(self.mfa_encryption_key.get_secret_value().encode())
            except (ValueError, TypeError) as exc:
                raise ValueError("MFA_ENCRYPTION_KEY must be a Fernet key") from exc
        if self.app_env == "production":
            if (
                not self.public_origin.startswith("https://")
                or not self.mfa_encryption_key
            ):
                raise ValueError(
                    "Production requires an HTTPS public origin and MFA encryption key"
                )
            if self.media_provider != "cloudinary":
                raise ValueError("Production requires Cloudinary private media storage")
            if self.database_url.hosts()[0].get("password") in {
                None,
                "local-development-only",
            }:
                raise ValueError("Production requires a database password")
        return self
