"""Package the already-built game and a dependency-free Node server for playtesting."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib

root = Path(__file__).resolve().parent.parent
assert (root / "dist/index.html").is_file(), "Run npm run build first."
out = root / "playtest"
out.mkdir(exist_ok=True)
archive = out / "Court-Kings-Local.zip"
readme = """COURT KINGS - LOCAL PLAYTEST

1. Extract this entire zip before launching.
2. Install Node.js 22.12 or newer if it is not already available.
3. Windows: double-click PLAY-WINDOWS.cmd.
   macOS/Linux: open a terminal in this folder, run node scripts/serve.mjs.
4. Open http://127.0.0.1:4173 and keep the terminal open.

No npm installation or internet connection is needed for this built package.
Do not open dist/index.html directly using file://.

The game saves on this browser origin. Export a backup in Settings before
moving the game to another origin or clearing your browser data.

Try Practice Lab for six athletes, coaches, a mascot, free recruits, and
repeatable lineup comparisons. R rerolls, F trains, Space starts/pauses,
and arrow keys move the selected athlete.

This is a local single-player alpha with animated geometric stand-ins.
Online multiplayer, paid purchases, and production model files are not included.

Source and updates: https://github.com/Lukhsa/auto-basketball
"""
launcher = '@echo off\r\ncd /d "%~dp0"\r\nnode scripts/serve.mjs\r\nif errorlevel 1 echo Install Node.js 22.12 or newer if the node command was not found.\r\npause\r\n'
with ZipFile(archive, "w", ZIP_DEFLATED, compresslevel=9) as z:
    for file in sorted((root / "dist").rglob("*")):
        if file.is_file():
            z.write(file, "Court-Kings/" + str(file.relative_to(root)))
    z.write(root / "scripts/serve.mjs", "Court-Kings/scripts/serve.mjs")
    z.writestr("Court-Kings/PLAY-WINDOWS.cmd", launcher)
    z.writestr("Court-Kings/READ-ME.txt", readme)
sha = hashlib.sha256(archive.read_bytes()).hexdigest()
(out / "SHA256SUMS").write_text(sha + "  " + archive.name + "\n")
print(f"Packaged {archive.name}: {archive.stat().st_size:,} bytes; SHA256 {sha}")
