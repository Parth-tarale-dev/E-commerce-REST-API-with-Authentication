from pydantic_settings import BaseSettings
from pydantic import ConfigDict
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "E-Commerce REST API"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "729ab5c81f3e792c3a0df472b5358cbcd7ee4e5d6d8db56bb7882260ff0d4fef"  # 32-byte secret hex
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    # Default to SQLite local database, override via env variables (e.g. Docker)
    DATABASE_URL: str = "sqlite:///./ecommerce.db"

    model_config = ConfigDict(env_file=".env", case_sensitive=True)

settings = Settings()
