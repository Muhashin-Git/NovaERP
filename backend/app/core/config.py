from urllib.parse import parse_qsl, quote_plus, urlencode, urlsplit, urlunsplit
from pydantic_settings import BaseSettings, SettingsConfigDict


DEFAULT_DEV_SECRET_KEY = "novaerp-super-secret-jwt-key-change-in-production-2026"


class Settings(BaseSettings):
    APP_NAME: str = "NovaERP"
    APP_ENV: str = "development"
    API_V1_PREFIX: str = "/api/v1"

    # Cloud / Neon PostgreSQL connection string (takes priority when set)
    DATABASE_URL: str = ""
    POSTGRES_URL: str = ""

    # Local PostgreSQL fallback configuration
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_NAME: str = "novaerp"
    DB_USER: str = "postgres"
    DB_PASSWORD: str = "Mu123456#"
    DB_SSLMODE: str = ""

    SECRET_KEY: str = DEFAULT_DEV_SECRET_KEY
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    WS_TICKET_EXPIRE_SECONDS: int = 30
    WS_MAX_CONNECTIONS_PER_USER: int = 8
    WS_MAX_FRAME_BYTES: int = 16384
    ATTACHMENT_URL_EXPIRE_SECONDS: int = 3600

    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 30

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@novaerp.com"
    SMTP_FROM_NAME: str = "NovaERP Security"
    SMTP_USE_TLS: bool = True
    SMTP_TIMEOUT_SECONDS: int = 8
    RESEND_API_KEY: str = ""

    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = ""

    # LLM-Powered Nova Copilot & Vision OCR (Optional — gracefully falls back to local ERP agent)
    AI_PROVIDER: str = "auto"  # auto | openai | gemini | anthropic | local
    AI_API_KEY: str = ""
    AI_MODEL: str = "gpt-4o-mini"
    AI_BASE_URL: str = ""
    AI_TIMEOUT_SECONDS: int = 20

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def uses_external_database_url(self) -> bool:
        return bool((self.DATABASE_URL or self.POSTGRES_URL).strip())

    @property
    def database_url(self) -> str:
        raw_url = (self.DATABASE_URL or self.POSTGRES_URL).strip()
        if raw_url:
            if raw_url.startswith("postgres://"):
                raw_url = "postgresql+psycopg2://" + raw_url[len("postgres://") :]
            elif raw_url.startswith("postgresql://"):
                raw_url = "postgresql+psycopg2://" + raw_url[len("postgresql://") :]

            parts = urlsplit(raw_url)
            query = dict(parse_qsl(parts.query, keep_blank_values=True))
            if "sslmode" not in query:
                if self.DB_SSLMODE:
                    query["sslmode"] = self.DB_SSLMODE
                elif parts.hostname and "neon.tech" in parts.hostname:
                    query["sslmode"] = "require"
            return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(query), parts.fragment))

        encoded_user = quote_plus(self.DB_USER)
        encoded_pass = quote_plus(self.DB_PASSWORD)
        url = (
            f"postgresql+psycopg2://{encoded_user}:{encoded_pass}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
        )
        if self.DB_SSLMODE:
            url = f"{url}?sslmode={quote_plus(self.DB_SSLMODE)}"
        return url

    @property
    def cors_origins(self) -> list[str]:
        raw_origins = [
            self.FRONTEND_URL,
            *(item.strip() for item in self.CORS_ORIGINS.split(",") if item.strip()),
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
        seen: set[str] = set()
        origins: list[str] = []
        for origin in raw_origins:
            cleaned = origin.strip().rstrip("/")
            if cleaned and cleaned not in seen:
                seen.add(cleaned)
                origins.append(cleaned)
        return origins

    def validate_production_security(self) -> None:
        if self.APP_ENV.lower() == "production":
            if self.SECRET_KEY == DEFAULT_DEV_SECRET_KEY or len(self.SECRET_KEY) < 32:
                raise RuntimeError(
                    "Insecure SECRET_KEY in production. Set a strong random SECRET_KEY (>= 32 chars)."
                )


settings = Settings()
settings.validate_production_security()
