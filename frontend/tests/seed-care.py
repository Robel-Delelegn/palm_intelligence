"""Create isolated care test data. Usage: PYTHONPATH=backend backend/.venv/bin/python frontend/tests/seed-care.py /tmp/new-directory"""

import json
import sys
from pathlib import Path
from uuid import uuid4

import numpy as np
from app.cli import main
from app.core.config import Settings
from app.main import create_app
from app.modules.satellite_processing.adapters import rgb_map
from fastapi.testclient import TestClient
from PIL import Image

root = Path(__file__).resolve().parents[2]
destination = Path(sys.argv[1]).resolve()
if destination.exists():
    raise SystemExit("Use a new directory for isolated test data.")
destination.mkdir(parents=True)
settings = Settings(
    f"sqlite:///{destination / 'palm.db'}",
    destination / "analysis",
    destination / "media",
    investigator_provider="fake",
)
main(["--database-url", settings.database_url, "init-db"])
for name in ("synthetic-farm.json", "provided-location-demo.json"):
    main(
        [
            "--database-url",
            settings.database_url,
            "import-farm",
            str(root / "contracts/examples" / name),
        ]
    )
fixture = json.loads(
    (root / "contracts/examples/provided-location-demo.json").read_text()
)
farm_id = str(uuid4())
fixture["farm"].update(
    farm_id=farm_id, name="Care integration test farm", is_synthetic=False
)
for i, palm in enumerate(fixture["palms"]):
    palm.update(palm_id=str(uuid4()), label=f"P{str(i + 1).zfill(3)}")
fixture_path = destination / "farm.json"
fixture_path.write_text(json.dumps(fixture))
main(["--database-url", settings.database_url, "import-farm", str(fixture_path)])
rgb_map.fetch_tile = lambda *args: np.broadcast_to(
    np.array([51, 102, 204], dtype=np.uint8), (256, 256, 3)
)
with TestClient(create_app(settings)) as client:
    response = client.post(f"/v1/farms/{farm_id}/analysis", json={})
    assert response.status_code == 200, response.text
    response = client.post(f"/v1/farms/{farm_id}/screening", json={})
    assert response.status_code == 200, response.text
    cases = client.get(f"/v1/farms/{farm_id}/cases").json()
    assert len(cases) >= 3, cases
    (destination / "fixture.json").write_text(
        json.dumps({"farm_id": farm_id, "cases": cases})
    )
Image.new("RGB", (128, 96), (40, 120, 60)).save(destination / "evidence.jpg")
print(f"Test data: {destination}")
