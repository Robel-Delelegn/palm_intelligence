"""Case-scoped read tools. No arbitrary URLs, SQL, identifiers or farm mutations."""

import base64
from io import BytesIO

from PIL import Image, ImageOps

from app.modules.investigation_agent.schemas.records import ToolStep


def photo_content(data: bytes, region: str = "whole") -> dict:
    with Image.open(BytesIO(data)) as original:
        photo = ImageOps.exif_transpose(original).convert("RGB")
        w, h = photo.size
        boxes = {
            "top": (0, 0, w, h // 2),
            "bottom": (0, h // 2, w, h),
            "left": (0, 0, w // 2, h),
            "right": (w // 2, 0, w, h),
        }
        if region in boxes:
            photo = photo.crop(boxes[region])
        photo.thumbnail((2048, 2048))
        output = BytesIO()
        photo.save(output, format="JPEG", quality=90)
    encoded = base64.b64encode(output.getvalue()).decode("ascii")
    return {
        "type": "input_image",
        "image_url": f"data:image/jpeg;base64,{encoded}",
        "detail": "high",
    }


def tools() -> list[dict]:
    definitions = [
        (
            "read_case_history",
            (
                "Read this palm's earlier questions, answers, findings and conversation. "
                "Use to check what was already tried or to answer a question about the "
                "case."
            ),
            {},
        ),
        (
            "read_measurement_history",
            (
                "Retrieve this palm's saved flagged measurements and the latest available "
                "measurement. Identify dates, missing history and limitations before "
                "discussing change. This does not acquire new satellite imagery."
            ),
            {},
        ),
        (
            "inspect_photo",
            (
                "Inspect a saved evidence photo again, optionally zooming into its top, "
                "bottom, left or right half. Use only a submission_id listed in the "
                "current case."
            ),
            {
                "submission_id": {"type": "string"},
                "region": {"type": "string", "enum": ["whole", "top", "bottom", "left", "right"]},
            },
        ),
    ]
    return [
        {
            "type": "function",
            "name": name,
            "description": description,
            "strict": True,
            "parameters": {
                "type": "object",
                "properties": properties,
                "required": list(properties),
                "additionalProperties": False,
            },
        }
        for name, description, properties in definitions
    ]


def public_context(context):
    return context.model_dump(mode="json", exclude={"longitude", "latitude"})


class CaseTools:
    def __init__(self, case, photos, latest_context=None):
        self.case = case
        self.photos = photos
        self.latest_context = latest_context
        self.steps = []

    def execute(self, name: str, args: dict):
        case = self.case
        if name not in {tool["name"] for tool in tools()}:
            raise ValueError("Unknown tool")
        if not isinstance(args, dict):
            raise ValueError("Tool arguments must be an object")
        if name != "inspect_photo" and args:
            raise ValueError("This tool takes no arguments")
        if name == "read_case_history":
            result = {
                "requests": [r.model_dump(mode="json") for r in case.requests],
                "evidence": [
                    e.model_dump(mode="json", exclude={"media_reference", "case_id"})
                    for e in case.evidence
                ],
                "findings": [f.model_dump(mode="json") for f in case.findings],
                "conversation": [t.model_dump(mode="json") for t in case.conversation[-30:]],
                "conversation_truncated": len(case.conversation) > 30,
            }
            summary = "Reviewed saved questions, answers and earlier findings."
        elif name == "read_measurement_history":
            contexts = [public_context(flag.context) for flag in case.flags]
            latest = self.latest_context(case) if self.latest_context else None
            if latest and latest.observation_id not in {f.observation_id for f in case.flags}:
                contexts.append(public_context(latest))
            result = {
                "measurements": contexts,
                "current_flag_observation_id": str(case.current_flag.observation_id),
                "limitations": (
                    "These are saved records, not a new acquisition. Reprocessing one "
                    "image does not show change over time. Do not compare different "
                    "sources or stale palm boundaries. RGB substitutes cannot diagnose "
                    "health or water status."
                ),
            }
            summary = f"Retrieved {len(contexts)} saved measurement record(s) for this palm."
        else:
            if set(args) != {"submission_id", "region"}:
                raise ValueError("Photo ID and region are required")
            region = args["region"]
            if region not in {"whole", "top", "bottom", "left", "right"}:
                raise ValueError("Unknown photo region")
            data = self.photos.get(args["submission_id"])
            if data is None:
                raise ValueError("This photo does not belong to this case")
            result = [photo_content(data, region)]
            summary = f"Opened the {region} view of photo {args['submission_id'][:8]}."
        self.steps.append(ToolStep(tool=name, summary=summary))
        return result
