#!/usr/bin/env bash
# Oyunu derler ve dist/ içeriğini gh-pages dalına gönderir (GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")/.."

REMOTE=$(git remote get-url origin)
SHA=$(git rev-parse --short HEAD)
SSH_CMD=$(git config core.sshCommand || true)

npm run build
touch dist/.nojekyll

TMP=$(mktemp -d)
cp -R dist/. "$TMP"
cd "$TMP"
git init -q
git checkout -q -b gh-pages
git add -A
git commit -q -m "Yayın: ${SHA}

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
if [ -n "$SSH_CMD" ]; then export GIT_SSH_COMMAND="$SSH_CMD"; fi
git push -f "$REMOTE" gh-pages
cd - >/dev/null
rm -rf "$TMP"
echo "gh-pages güncellendi (${SHA})."
