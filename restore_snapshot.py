"""Puts the project back exactly as it was before the autonomous work session (Dec 12, 2026).

The snapshot in .snapshot-before-autonomous/ holds every source file, test, tool and document as they were.
Running this script:
  1. deletes every file in src/, tools/ and the test scripts (tests/*.py) that is not in the snapshot (so
     anything added since goes),
  2. copies every snapshot file back over the current one (so anything changed goes back),
  3. leaves tests/out/ (screenshots) alone, and leaves the snapshot itself and this script in place.
Usage: python restore_snapshot.py        (asks first)   or   python restore_snapshot.py --yes
"""
import pathlib
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SNAP = ROOT / '.snapshot-before-autonomous'


def main():
    files = [l.strip()[2:] for l in (SNAP / 'MANIFEST.txt').read_text().splitlines() if l.strip().startswith('./')]
    files = [f for f in files if f != 'MANIFEST.txt']
    keep = set(files)
    if '--yes' not in sys.argv:
        ans = input('Restore the project to the snapshot from before the autonomous session? Type yes: ')
        if ans.strip().lower() != 'yes':
            print('Nothing changed.')
            return
    removed = 0
    for folder, pattern in (('src', '*'), ('tools', '*'), ('tests', '*.py')):
        for p in (ROOT / folder).glob(pattern):
            if p.is_file() and str(p.relative_to(ROOT)).replace('\\', '/') not in keep:
                p.unlink()
                removed += 1
    for f in files:
        dst = ROOT / f
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(SNAP / f, dst)
    print('Restored %d files from the snapshot, removed %d added since. index.html is the snapshot\'s build.' % (len(files), removed))


if __name__ == '__main__':
    main()
