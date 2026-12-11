"""Build the two downloadable Sprig bundles from the checked-out Git commit.

Run with Python 3.10+, Git, Node 22.22+ and npm. Generated files go to
releases/. Local changes, untracked files and signing data stay out of the build.
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
import subprocess
import tempfile
import time
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "releases"


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def files_below(folder: Path) -> dict[str, Path]:
    return {
        p.relative_to(folder).as_posix(): p
        for p in folder.rglob("*")
        if p.is_file() and not p.is_symlink()
    }


def check_embedded_assets(web: Path, native: Path) -> None:
    """The iPhone loader embeds exactly the same bytes as the web worker."""
    for name in ("sprig.onnx", "engine.wasm"):
        expected = (web / "vision" / name).read_bytes()
        parts = (native / "vision" / (name + ".js")).read_text(encoding="utf-8")
        actual = bytearray()
        for length, offset, data in re.findall(
            r'window\.sprigPart\((\d+),(\d+),"([A-Za-z0-9+/=]+)"\);', parts
        ):
            if int(length) != len(expected) or int(offset) != len(actual):
                raise ValueError(f"Bad embedded chunk in {name}")
            actual.extend(base64.b64decode(data, validate=True))
        if actual != expected:
            raise ValueError(f"Bundled bytes differ for {name}")


def pack(path: Path, prefix: str, files: dict[str, Path], stamp: tuple) -> str:
    with zipfile.ZipFile(path, "w") as archive:
        for name, source in sorted(files.items()):
            entry = zipfile.ZipInfo(prefix + "/" + name, stamp)
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, source.read_bytes(), zipfile.ZIP_DEFLATED, 6)
    with zipfile.ZipFile(path) as archive:
        bad = archive.testzip()
        if bad:
            raise ValueError(f"Invalid ZIP member {bad}")
    return hashlib.sha256(path.read_bytes()).hexdigest() + "  " + path.name


def main() -> None:
    revision = git("rev-parse", "HEAD")
    stamp = time.gmtime(int(git("show", "-s", "--format=%ct", revision)))[:6]
    print(f"Building committed source at {revision}", flush=True)
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="sprig-release-") as tmp:
        source = Path(tmp) / "source.zip"
        checkout = Path(tmp) / "sprig"
        subprocess.run(
            ["git", "archive", "--format=zip", "-o", str(source), revision],
            check=True,
            cwd=ROOT,
        )
        with zipfile.ZipFile(source) as archive:
            archive.extractall(checkout)
        app = checkout / "app"
        version = json.loads((app / "package.json").read_text(encoding="utf-8"))[
            "version"
        ]
        if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
            raise ValueError("Expected a three-part numeric version")
        for command in [["ci"], ["run", "check"], ["test"], ["run", "ios"]]:
            subprocess.run(["npm", *command], cwd=app, check=True)

        web = app / "dist"
        iphone = checkout / "iPhone"
        check_embedded_assets(web, iphone / "Sprig" / "Garden")
        hashes = []
        for name, prefix, folder in [
            ("web", "sprig-web", web),
            ("iphone-source", "Sprig-iPhone", iphone),
        ]:
            files = files_below(folder)
            files.pop("sync-web.mjs", None)
            for notice in ("LICENSE", "NOTICE"):
                files[notice] = checkout / notice
            destination = OUT / f"sprig-{name}-{version}.zip"
            hashes.append(pack(destination, prefix, files, stamp))
        (OUT / "SHA256SUMS.txt").write_text("\n".join(hashes) + "\n", encoding="utf-8")
        print("\n".join(hashes))


if __name__ == "__main__":
    main()
