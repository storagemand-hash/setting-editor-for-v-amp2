#!/bin/sh
# Veröffentlicht den Ordner app/ aus dem letzten Commit von main als Webseite (GitHub Pages, Zweig gh-pages).
set -e
cd "$(dirname "$0")/.."
[ -z "$(git status --porcelain app)" ] || { echo "In app/ gibt es Änderungen ohne Commit."; exit 1; }
git fetch -q origin
ALT=$(git rev-parse -q --verify origin/gh-pages || true)
LEER=$(git hash-object -w --stdin </dev/null)
BAUM=$( { git ls-tree main:app; printf '100644 blob %s\t.nojekyll\n' "$LEER"; } | git mktree)
if [ -n "$ALT" ] && [ "$(git rev-parse "$ALT^{tree}")" = "$BAUM" ]; then echo "Die Webseite ist schon aktuell."; exit 0; fi
NEU=$(git commit-tree "$BAUM" ${ALT:+-p "$ALT"} -m "Webseite aus $(git rev-parse --short main)")
git push -q origin "$NEU:refs/heads/gh-pages"
echo "Veröffentlicht: https://storagemand-hash.github.io/setting-editor-for-v-amp2/ (nach ein bis zwei Minuten)"
