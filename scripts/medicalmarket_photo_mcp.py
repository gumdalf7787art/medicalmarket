"""Mac stdio MCP for Medical Market. Requires existing Keychain service + account."""
import json
import os
import subprocess
import sys
from pathlib import Path
from guide_photo import TOOL, download


def read_token():
    service = os.environ["MM_KEYCHAIN_SERVICE"]
    account = os.environ["MM_KEYCHAIN_ACCOUNT"]
    if not service or not account:
        raise ValueError("Keychain service/account required")
    return subprocess.run(
        ["/usr/bin/security", "find-generic-password", "-s", service, "-a", account, "-w"],
        capture_output=True, text=True, check=True, timeout=40
    ).stdout.strip()


def handle(msg):
    if "id" not in msg:
        return
    response = {"jsonrpc": "2.0", "id": msg["id"]}
    method, params = msg.get("method"), msg.get("params") or {}
    if method == "initialize":
        version = params.get("protocolVersion")
        result = {"protocolVersion": version if version in ("2025-11-25","2025-06-18","2025-03-26","2024-11-05") else "2025-11-25",
                  "serverInfo": {"name": "medicalmarket-photos", "version": "1.0.0"}, "capabilities": {"tools": {}}}
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": [TOOL]}
    elif method == "tools/call" and params.get("name") == TOOL["name"]:
        try:
            root = Path(os.environ["MM_PHOTO_DIR"])
            if not root.is_absolute():
                raise ValueError("MM_PHOTO_DIR must be absolute")
            saved = download(params["arguments"], read_token(), root)
            result = {"content": [{"type":"text", "text":json.dumps(saved,ensure_ascii=False)}]}
        except Exception as err:
            message = str(err) if isinstance(err,ValueError) else "Check Keychain, network and mounted output directory"
            result = {"isError":True,"content":[{"type":"text","text":message}]}
    else:
        return {**response,"error":{"code":-32601,"message":"Method not found"}}
    return {**response, "result": result}


if __name__ == "__main__":
    for line in sys.stdin.buffer:
        try:
            out = handle(json.loads(line))
        except Exception:
            out = {"jsonrpc":"2.0","id":None,"error":{"code":-32700,"message":"Invalid request"}}
        if out is not None:
            print(json.dumps(out),flush=True)
