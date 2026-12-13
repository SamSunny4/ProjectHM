"""Start the local Roamio demo using only installed, project-local assets."""

import argparse
import ipaddress
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
API = ROOT / "api"
WEB = ROOT / "web"
GUIDE = ROOT / "guide"


def check_port(port: int, host: str = "127.0.0.1") -> None:
    with socket.socket() as probe:
        try:
            probe.bind((host, port))
        except OSError:
            sys.exit(
                f"Port {port} is in use. Stop the previous demo before restarting."
            )


def detect_lan_ips() -> list[str]:
    ips: set[str] = set()
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.add(ip)
    except OSError:
        pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(("192.0.2.1", 80))
            ip = probe.getsockname()[0]
            if not ip.startswith("127.") and not ip.startswith("169.254."):
                ips.add(ip)
    except OSError:
        pass
    return sorted(ips)


def ensure_dev_certs(cert_dir: Path, lan_ips: list[str]) -> tuple[Path, Path]:
    from cryptography import x509
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import rsa
    from cryptography.x509.oid import NameOID

    cert_dir.mkdir(parents=True, exist_ok=True)
    cert_path = cert_dir / "roamio-lan.crt"
    key_path = cert_dir / "roamio-lan.key"

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name(
        [x509.NameAttribute(NameOID.COMMON_NAME, "Roamio Local & LAN Dev")]
    )
    san_entries: list[x509.GeneralName] = [
        x509.DNSName("localhost"),
        x509.IPAddress(ipaddress.ip_address("127.0.0.1")),
    ]
    cert_ips = list(lan_ips)
    if "192.168.137.1" not in cert_ips:
        cert_ips.append("192.168.137.1")
    for ip in cert_ips:
        san_entries.append(x509.IPAddress(ipaddress.ip_address(ip)))

    now = datetime.now(UTC)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - timedelta(minutes=5))
        .not_valid_after(now + timedelta(days=30))
        .add_extension(x509.SubjectAlternativeName(san_entries), critical=False)
        .sign(key, hashes.SHA256())
    )
    key_path.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return cert_path, key_path


def start_android_preview(port: int, processes: list) -> str:
    """Start an explicitly requested Quick Tunnel and allow only its assigned origin."""
    local = ROOT / ".local" / "cloudflared-windows-amd64.exe"
    binary = str(local) if os.name == "nt" and local.is_file() else shutil.which("cloudflared")
    if not binary:
        sys.exit("Install cloudflared to use --android-preview.")
    with tempfile.TemporaryFile() as log:
        tunnel = subprocess.Popen(
            [binary, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
            stdout=log, stderr=subprocess.STDOUT,
        )
        processes.append(tunnel)
        for _ in range(160):
            time.sleep(0.25)
            log.seek(0)
            output = log.read().decode(errors="replace")
            match = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com\b", output)
            if tunnel.poll() is not None:
                break
            if match:
                return match.group()
        sys.exit("Could not start the HTTPS preview. " + output[-600:])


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
        "--api-port", type=int, default=8173, help="port for FastAPI backend"
    )
    parser.add_argument(
        "--web-port", type=int, default=4173, help="HTTP port for Vite host preview"
    )
    parser.add_argument(
        "--https-port",
        type=int,
        default=4443,
        help="HTTPS port when --https is enabled (for LAN camera/GPS/SW)",
    )
    parser.add_argument(
        "--lan",
        action="store_true",
        help="bind services to 0.0.0.0 and allow LAN origins for multi-device testing",
    )
    parser.add_argument(
        "--https",
        action="store_true",
        help="also launch an HTTPS preview listener with a local self-signed dev certificate",
    )
    parser.add_argument(
        "--android-preview", action="store_true",
        help="publish an isolated demo via a temporary public Cloudflare HTTPS link",
    )
    parser.add_argument(
        "--state-dir",
        default="",
        help="override ROAMIQ_STATE_DIR (default .local/demo)",
    )
    args = parser.parse_args()
    if args.android_preview:
        if args.lan or args.https or args.state_dir or args.reset:
            parser.error("--android-preview uses its own isolated state and loopback listeners")
        if args.web_port == 4173:
            args.web_port = 4174
        if args.api_port == 8173:
            args.api_port = 8174
    node = shutil.which("node")
    if not node:
        sys.exit("Install Node.js 22 before starting.")
    bind_host = "0.0.0.0" if args.lan else "127.0.0.1"
    lan_ips = detect_lan_ips() if args.lan else []
    check_port(args.api_port, bind_host)
    check_port(args.web_port, bind_host)
    if args.https:
        check_port(args.https_port, bind_host)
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
    origins = {
        f"http://127.0.0.1:{args.web_port}",
        f"http://localhost:{args.web_port}",
        f"http://127.0.0.1:{args.api_port}",
        f"http://localhost:{args.api_port}",
    }
    if args.https:
        origins.update(
            {
                f"https://127.0.0.1:{args.https_port}",
                f"https://localhost:{args.https_port}",
            }
        )
    origin_ips = list(lan_ips)
    if args.lan and "192.168.137.1" not in origin_ips:
        origin_ips.append("192.168.137.1")
    for ip in origin_ips:
        origins.update(
            {
                f"http://{ip}:{args.web_port}",
                f"http://{ip}:{args.api_port}",
                f"https://{ip}:{args.https_port}",
            }
        )
    if os.getenv("ROAMIQ_ALLOWED_ORIGINS"):
        origins.update(
            o.strip() for o in os.getenv("ROAMIQ_ALLOWED_ORIGINS", "").split(",") if o.strip()
        )
    env = {
        **os.environ,
        "ROAMIQ_HOST": bind_host,
        "ROAMIQ_PORT": str(args.api_port),
        "ROAMIQ_ALLOWED_ORIGINS": ",".join(sorted(origins)),
        "API_ORIGIN": origin,
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    if args.state_dir:
        env["ROAMIQ_STATE_DIR"] = str(Path(args.state_dir).resolve())
    else:
        env.setdefault("ROAMIQ_STATE_DIR", str(ROOT / ".local" / "demo"))
    if args.reset:
        subprocess.run(
            [sys.executable, "-m", "scripts.reset"], cwd=API, env=env, check=True
        )
    processes = []
    preview_state = None
    public_url = None
    try:
        if args.android_preview:
            preview_state = tempfile.TemporaryDirectory(prefix="roamio-android-")
            for key in ("ROAMIQ_DB_PATH", "ROAMIQ_GUIDE_DB", "ROAMIQ_OPERATOR_PASSWORD",
                        "ROAMIQ_SIGNING_SECRET", "HTTPS_CERT", "HTTPS_KEY"):
                env.pop(key, None)
            public_url = start_android_preview(args.web_port, processes)
            env.update({
                "ROAMIQ_STATE_DIR": preview_state.name,
                "ROAMIQ_SECURE_COOKIES": "1",
                "ROAMIQ_ALLOWED_ORIGINS": public_url,
                "ROAMIQ_NATS_URL": "",
                "__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS": public_url.removeprefix("https://"),
            })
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
                    bind_host,
                    "--port",
                    str(args.web_port),
                    "--strictPort",
                    "--bypass-lock",
                ],
                cwd=WEB,
                env=env,
            )
        )
        if args.https:
            cert_path, key_path = ensure_dev_certs(ROOT / ".local" / "lan-certs", lan_ips)
            https_env = {
                **env,
                "HTTPS_CERT": str(cert_path),
                "HTTPS_KEY": str(key_path),
            }
            processes.append(
                subprocess.Popen(
                    [
                        node,
                        "node_modules/vite/bin/vite.js",
                        "preview",
                        "--host",
                        bind_host,
                        "--port",
                        str(args.https_port),
                        "--strictPort",
                        "--bypass-lock",
                    ],
                    cwd=WEB,
                    env=https_env,
                )
            )
        if public_url:
            print(f"Android Chrome · temporary public demo: {public_url}/", flush=True)
            print("Use this same link on both phones. Ctrl+C ends access and clears preview data.", flush=True)
        else:
            print(f"Visitor URL:  http://127.0.0.1:{args.web_port}/ (API docs: {origin}/docs)", flush=True)
        print(f"Navigation hub: http://127.0.0.1:{args.web_port}/navigation  (/nav , /urls)", flush=True)
        print(f"Operator URL: http://127.0.0.1:{args.web_port}/operator", flush=True)
        if not env.get("ROAMIQ_OPERATOR_PASSWORD"):
            print(f"Operator password file: {Path(env['ROAMIQ_STATE_DIR']) / 'operator.key'}", flush=True)
        print(f"Scanner URL:  http://127.0.0.1:{args.web_port}/scanner  (/staff , /scanner/entry , /scanner/exit)", flush=True)
        for ip in lan_ips:
            print(f"LAN HTTP:     http://{ip}:{args.web_port}/  (/navigation , /operator , /staff , /scanner)", flush=True)
            if args.https:
                print(f"LAN HTTPS:    https://{ip}:{args.https_port}/  (/navigation , /operator , /staff , /scanner · SW + GPS + Camera)", flush=True)
        print("Press Ctrl+C to stop.", flush=True)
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
        if preview_state:
            preview_state.cleanup()


if __name__ == "__main__":
    main()
