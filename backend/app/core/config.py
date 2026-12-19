"""Local runtime settings; importing this module does not open a database."""

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Settings:
    database_url: str
    imagery_directory: Path = PROJECT_ROOT / "data" / "processed" / "analysis"
    # Farmer photo evidence. None keeps media next to the imagery directory, so test and
    # temporary settings never write into the shared local data folder.
    media_directory: Path | None = None
    investigator_provider: str = "openai"
    openai_api_key: str = field(default="", repr=False)
    openai_model: str = "gpt-6-luna"
    palm_detector_api_key: str = field(default="", repr=False)
    palm_detector_model_id: str = "date-palm-crown/4"
    openai_palm_detector_model: str = "gpt-6.3-astra"
    openai_palm_max_tiles: int = 4

    openai_transcription_model: str = "gpt-transcribe"

    @property
    def media_root(self) -> Path:
        return self.media_directory or self.imagery_directory.parent / "evidence-media"

    @classmethod
    def from_environment(cls) -> "Settings":
        load_dotenv(PROJECT_ROOT / "backend" / ".env", override=False)
        database_path = PROJECT_ROOT / "data" / "local" / "palm.db"
        return cls(
            investigator_provider=os.environ.get("PALM_INVESTIGATOR", "openai"),
            openai_api_key=os.environ.get("OPENAI_API_KEY", "").strip(),
            openai_model=os.environ.get("OPENAI_MODEL", "gpt-6-luna"),
            palm_detector_api_key=os.environ.get("ROBOFLOW_API_KEY", "").strip(),
            palm_detector_model_id=os.environ.get("PALM_DETECTOR_MODEL_ID", "date-palm-crown/4"),
            openai_palm_max_tiles=int(os.environ.get("OPENAI_PALM_MAX_TILES", "4")),
            openai_palm_detector_model=os.environ.get(
                "OPENAI_PALM_DETECTOR_MODEL", "gpt-6.3-astra"
            ),
            openai_transcription_model=os.environ.get(
                "OPENAI_TRANSCRIPTION_MODEL", "gpt-transcribe"
            ),
            database_url=os.environ.get("PALM_DATABASE_URL", f"sqlite:///{database_path}"),
            imagery_directory=Path(
                os.environ.get(
                    "PALM_IMAGERY_DIRECTORY", str(PROJECT_ROOT / "data" / "processed" / "analysis")
                )
            ),
            media_directory=Path(
                os.environ.get(
                    "PALM_MEDIA_DIRECTORY", str(PROJECT_ROOT / "data" / "local" / "media")
                )
            ),
        )
