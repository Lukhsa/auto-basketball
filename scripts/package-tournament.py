"""Package the built tournament separately from the earlier classic playtest."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib

root = Path(__file__).resolve().parent.parent
assert (root / 'dist/index.html').is_file(), 'Run npm run build first.'
out = root / 'playtest'
out.mkdir(exist_ok=True)
archive = out / 'Court-Kings-Tournament.zip'
readme = '''COURT KINGS - EIGHT-TEAM TOURNAMENT

1. Extract the entire zip.
2. Use Node.js 22.12 or newer (already installed if you run the game in VS Code).
3. Windows: double-click PLAY-WINDOWS.cmd.
   macOS/Linux: open a terminal here and run node scripts/serve.mjs.
4. Open the localhost address printed by the server. Keep the terminal open.

No npm install, account or internet connection is needed for this package.
Do not open dist/index.html directly. You must run the included local server.

START HERE
Choose Street chemistry, seed 42, and Start tournament.
Buy Rocket, Upgrade for 4 gold, select Rocket, then click an empty formation tile.
Choose your tactics and Play round. Next round awards income and refreshes shops.
Three matching copies merge. Four XP unlocks 4 players; eight more unlocks 5.

You + seven persistent AI crews. Seven league rounds, top-four semifinals, final.
45-second automatic single-ball games. Ties get overtime and a golden basket.
Watch any court, pause, adjust speed or Skip animation to resolve the same game.
Progress saves in this browser. Interrupted rounds return to preparation.
The original multi-ball prototype remains under Original prototype.

This is a gameplay prototype. Procedural 3D stand-ins are used when WebGL is
available; the tactical canvas view works otherwise. Real models, fans,
augments, online matchmaking, purchases and final balance are not included.

This package does not modify your existing VS Code project or Blender files.
Branch: https://github.com/Lukhsa/auto-basketball/tree/prototype/eight-team-tournament
'''
launcher = '@echo off\r\ncd /d "%~dp0"\r\nnode scripts/serve.mjs\r\nif errorlevel 1 echo Check that Node.js 22.12 or newer is installed and port 4173 is free.\r\npause\r\n'
with ZipFile(archive, 'w', ZIP_DEFLATED, compresslevel=9) as z:
    for file in sorted((root / 'dist').rglob('*')):
        if file.is_file():
            z.write(file, 'Court-Kings-Tournament/' + file.relative_to(root).as_posix())
    z.write(root / 'scripts/serve.mjs', 'Court-Kings-Tournament/scripts/serve.mjs')
    z.write(root / 'docs/TOURNAMENT_PROTOTYPE.md', 'Court-Kings-Tournament/DESIGN-AND-QA.md')
    z.writestr('Court-Kings-Tournament/PLAY-WINDOWS.cmd', launcher)
    z.writestr('Court-Kings-Tournament/READ-ME.txt', readme)
sha = hashlib.sha256(archive.read_bytes()).hexdigest()
(out / 'TOURNAMENT-SHA256SUMS').write_text(sha + '  ' + archive.name + '\n')
print(f'{archive.name}: {archive.stat().st_size:,} bytes; SHA256 {sha}')
