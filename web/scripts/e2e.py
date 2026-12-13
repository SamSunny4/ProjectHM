"""Run the browser suite against production assets and throwaway local state."""

import os
import socket
import subprocess
import sys
import time
from contextlib import ExitStack
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import ProxyHandler, build_opener
from uuid import uuid4

WEB = Path(__file__).resolve().parents[1]
LOOPBACK = "127.0.0.1"


def test_ports() -> tuple[int, int]:
    with socket.socket() as api, socket.socket() as web:
        api.bind((LOOPBACK, 0))
        web.bind((LOOPBACK, 0))
        return api.getsockname()[1], web.getsockname()[1]


def wait_for_service(process: subprocess.Popen, url: str) -> None:
    client = build_opener(ProxyHandler({}))
    deadline = time.monotonic() + 30
    while time.monotonic() < deadline and process.poll() is None:
        try:
            with client.open(url, timeout=0.5):
                return
        except OSError:
            time.sleep(0.1)
    raise RuntimeError(f"Test service failed to start at {url}")


def stop(process: subprocess.Popen) -> None:
    if process.poll() is None:
        process.terminate()
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()


def main() -> int:
    api_port, web_port = test_ports()
    api_origin = f"http://{LOOPBACK}:{api_port}"
    web_origin = f"http://{LOOPBACK}:{web_port}"
    password = uuid4().hex
    with TemporaryDirectory(prefix="roamio-e2e-") as state, ExitStack() as servers:
        env = {
            **os.environ,
            "ROAMIQ_STATE_DIR": state,
            "ROAMIQ_DB_PATH": str(Path(state) / "db.sqlite3"),
            "ROAMIQ_GUIDE_DB": str(Path(state) / "walk.json"),
            "ROAMIQ_SIGNING_SECRET": uuid4().hex,
            "ROAMIQ_OPERATOR_USER": "admin",
            "ROAMIQ_OPERATOR_PASSWORD": password,
            "ROAMIQ_ALLOWED_ORIGINS": web_origin,
            "ROAMIQ_SECURE_COOKIES": "off",
            "ROAMIQ_WEATHER": "off",
            "ROAMIQ_SIMULATED_CLOCK": "1",
            "ROAMIQ_NATS_URL": "",
            "ROAMIQ_E2E_PASSWORD": password,
            "ROAMIQ_E2E_URL": web_origin,
            "API_ORIGIN": api_origin,
            "HTTPS_CERT": "",
            "HTTPS_KEY": "",
        }
        api = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "app.main:app", "--port", str(api_port), "--no-access-log"],
            cwd=WEB.parent / "api",
            env=env,
        )
        servers.callback(stop, api)
        wait_for_service(api, api_origin + "/api/v1/places")
        web = subprocess.Popen(
            ["node", "node_modules/vite/bin/vite.js", "preview", "--host", LOOPBACK, "--port", str(web_port),
             "--strictPort", "--bypass-lock"],
            cwd=WEB,
            env=env,
        )
        servers.callback(stop, web)
        wait_for_service(web, web_origin)
        return subprocess.run(
            ["node", "node_modules/@playwright/test/cli.js", "test", *sys.argv[1:]], cwd=WEB, env=env, check=False
        ).returncode


if __name__ == "__main__":
    raise SystemExit(main())
