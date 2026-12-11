"""Application settings, loaded from environment / .env file."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """All runtime configuration for the Circuvert API.

    Values come from the process environment or from backend/.env.
    Every field has a safe local default so the team can run the API
    before Supabase / Gemini credentials exist.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- App ---
    APP_NAME: str = "Circuvert API"
    API_V1_PREFIX: str = "/api/v1"

    # --- Database ---
    # Empty => fall back to a local SQLite file so the scaffold runs with zero setup.
    DATABASE_URL: str = ""

    # --- Auth ---
    JWT_SECRET: str = "dev-only-insecure-secret-change-me-in-dotenv-32b+"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = 24

    # --- Supabase (Postgres + Storage) ---
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""

    # --- AI (Gemini) ---
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # --- CORS ---
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def sqlalchemy_url(self) -> str:
        """Effective database URL: Supabase Postgres if configured, else local SQLite."""
        if self.DATABASE_URL.strip():
            return self.DATABASE_URL.strip()
        return "sqlite:///./dev.db"

    @property
    def is_sqlite(self) -> bool:
        return self.sqlalchemy_url.startswith("sqlite")

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance (one per process)."""
    return Settings()


settings = get_settings()
