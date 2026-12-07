"""Local runtime settings; importing this module does not open a database."""

import os
from dataclasses import dataclass
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Settings:
    database_url: str
    imagery_directory: Path = PROJECT_ROOT / "data" / "processed" / "analysis"

    @classmethod
    def from_environment(cls) -> "Settings":
        database_path = PROJECT_ROOT / "data" / "local" / "palm.db"
        return cls(
            database_url=os.environ.get("PALM_DATABASE_URL", f"sqlite:///{database_path}"),
            imagery_directory=Path(
                os.environ.get(
                    "PALM_IMAGERY_DIRECTORY", str(PROJECT_ROOT / "data" / "processed" / "analysis")
                )
            ),
        )
