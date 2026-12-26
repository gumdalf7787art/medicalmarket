"""Medical Market guide photo tool. Import from the existing Mac MCP."""
import hashlib
import re
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = "https://medicalmarket.co.kr"
UA = "MedicalMarket-GuidePublisher/1.1 (+https://medicalmarket.co.kr)"
TOOL = {
    "name": "download_guide_photo",
    "description": "공개 글에 직접 등록된 사진을 로컬에 저장합니다. 글 수정이나 발행은 하지 않습니다.",
    "inputSchema": {
        "type": "object", "required": ["slug", "image"], "additionalProperties": False,
        "properties": {"slug": {"type": "string"}, "image": {"type": "string"}}
    }
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def download(args, token, root):
    slug, image = args["slug"], args["image"]
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,119}", slug):
        raise ValueError("Invalid guide slug")
    match = re.fullmatch(r"(?:https://medicalmarket\.co\.kr)?/media/([a-f0-9-]{36}\.webp)", image)
    if not match or not re.fullmatch(r"mm_guide_[a-f0-9]{64}", token):
        raise ValueError("Check the guide connection and original /media/ path")
    name = match[1]
    query = urlencode({"slug": slug, "name": name})
    req = Request(ORIGIN + "/api/guide-photo?" + query, headers={
        "User-Agent": UA, "Accept": "image/*", "Authorization": "Bearer " + token})
    limit = 16 * 1024 * 1024
    try:
        with build_opener(NoRedirect).open(req, timeout=30) as resp:
            if resp.status != 200 or resp.headers.get_content_type() != "image/webp":
                raise ValueError("Expected HTTP 200 image/webp")
            data = resp.read(limit + 1)
            ray = resp.headers.get("CF-Ray", "")
    except HTTPError as err:
        raise ValueError("HTTP %d CF-Ray %s %s" % (
            err.code, err.headers.get("CF-Ray", ""), err.headers.get_content_type())) from None
    if (len(data) > limit or data[:4] != b"RIFF" or data[8:12] != b"WEBP"
            or int.from_bytes(data[4:8], "little") + 8 != len(data)):
        raise ValueError("Invalid or incomplete WebP")
    folder = Path(root).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    dest = folder / name
    try:
        with dest.open("xb") as out:
            try:
                out.write(data)
                out.flush()
            except OSError:
                dest.unlink(missing_ok=True)
                raise
        status = "saved"
    except FileExistsError:
        if dest.is_symlink() or not dest.is_file() or dest.stat().st_size != len(data) or dest.read_bytes() != data:
            raise ValueError("Different existing file; no overwrite")
        status = "unchanged"
    return {"status": status, "path": str(dest), "bytes": len(data),
            "sha256": hashlib.sha256(data).hexdigest(), "ray": ray}
