"""Trinity Overwatch - co-op for two or three players, on one screen or online. Run: python app.py"""
import hashlib
import mimetypes
import os
from pathlib import Path

import uvicorn
from fastapi import FastAPI, WebSocket
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from rooms import Rooms

# Windows can register .js as text/plain, which makes browsers refuse ES modules.
mimetypes.add_type("text/javascript", ".js")

HERE = Path(__file__).parent
STATIC = HERE / "static"

app = FastAPI(title="Trinity Overwatch", docs_url=None, redoc_url=None, openapi_url=None)
rooms = Rooms()


class FreshFiles(StaticFiles):
    """Static files that browsers check for changes every time, so an update shows on the next reload."""

    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        response.headers["Cache-Control"] = "no-cache"
        return response


def build_id():
    """Changes whenever the game's code changes. Players in one room need the same version."""
    files = sorted((STATIC / "js").rglob("*.js"))
    stamp = "".join(f"{f.name}{f.stat().st_size}{f.stat().st_mtime_ns}" for f in files)
    return hashlib.sha1(stamp.encode()).hexdigest()[:10]


@app.get("/", response_class=HTMLResponse)
def index():
    page = (HERE / "templates" / "index.html").read_text(encoding="utf-8")
    return HTMLResponse(page.replace("{{ build }}", build_id()), headers={"Cache-Control": "no-cache"})


@app.websocket("/ws")
async def play_online(socket: WebSocket):
    await rooms.serve(socket)


app.mount("/static", FreshFiles(directory=STATIC), name="static")


if __name__ == "__main__":
    # Browsers only expose controllers on localhost or https, so the default is this computer only.
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", 5050))
    print(f"Trinity Overwatch: http://localhost:{port}")
    uvicorn.run(app, host=host, port=port, log_level="warning", ws_max_size=2**20, ws_ping_interval=10, ws_ping_timeout=15)
