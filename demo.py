"""Start the local RoamIQ demo using only installed, project-local assets."""

import argparse
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
API = ROOT / "api"
WEB = ROOT / "web"
GUIDE = ROOT / "guide"


def check_port(port: int) -> None:
    with socket.socket() as probe:
        try:
            probe.bind(("127.0.0.1", port))
        except OSError:
            sys.exit(
                f"Port {port} is in use. Stop the previous demo before restarting."
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--build", action="store_true", help="rebuild the guide and host first"
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="erase only the configured demo state and reseed",
    )
    parser.add_argument(
        "--api-port", type=int, default=8173, help="private loopback port for FastAPI"
    )
    args = parser.parse_args()
    node = shutil.which("node")
    if not node:
        sys.exit("Install Node.js 22 before starting.")
    check_port(args.api_port)
    check_port(4173)
    if args.build:
        npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
        if not npm:
            sys.exit("npm is required for --build.")
        for folder in (GUIDE, WEB):
            subprocess.run([npm, "run", "build"], cwd=folder, check=True)
    for file in (
        "index.html",
        "guide/entry.js",
        "assets.json",
        "sw.js",
        "map/walk.geojson",
    ):
        if not (WEB / "dist" / file).is_file():
            sys.exit("Build missing. Install dependencies and run demo.py --build.")
    origin = f"http://127.0.0.1:{args.api_port}"
    env = {
        **os.environ,
        "ROAMIQ_HOST": "127.0.0.1",
        "ROAMIQ_PORT": str(args.api_port),
        "API_ORIGIN": origin,
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    env.setdefault("ROAMIQ_STATE_DIR", str(ROOT / ".local" / "demo"))
    if args.reset:
        subprocess.run(
            [sys.executable, "-m", "scripts.reset"], cwd=API, env=env, check=True
        )
    processes = []
    try:
        backend = subprocess.Popen([sys.executable, "-m", "app.run"], cwd=API, env=env)
        processes.append(backend)
        for _ in range(100):
            if backend.poll() is not None:
                sys.exit("API startup failed.")
            try:
                with urlopen(f"{origin}/api/v1/places", timeout=0.5) as response:
                    if response.status == 200:
                        break
            except OSError:
                time.sleep(0.1)
        else:
            sys.exit("API did not become ready.")
        processes.append(
            subprocess.Popen(
                [
                    node,
                    "node_modules/vite/bin/vite.js",
                    "preview",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "4173",
                    "--strictPort",
                ],
                cwd=WEB,
                env=env,
            )
        )
        print(
            "Open / for visitors and /admin in a separate profile. Press Ctrl+C to stop.",
            flush=True,
        )
        while all(child.poll() is None for child in processes):
            time.sleep(0.5)
        sys.exit("A demo service exited.")
    except KeyboardInterrupt:
        pass
    finally:
        for child in reversed(processes):
            if child.poll() is None:
                child.terminate()
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()


if __name__ == "__main__":
    main()
