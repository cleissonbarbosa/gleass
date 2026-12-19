#!/usr/bin/env bash
# Recreate the copy from the upstream commit, including its licence and our
# patches, without touching the working tree. Run from the repository root.
set -euo pipefail

pin=$(sed -n 's/^- Commit: `\([0-9a-f]\{40\}\)`.*/\1/p' vendor/liquid-glass/UPSTREAM.md)
if [[ ! $pin =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Expected one full commit ID in vendor/liquid-glass/UPSTREAM.md' >&2
  exit 1
fi

tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
git init -q "$tmp"
git -C "$tmp" fetch -q --depth=1 https://github.com/bilalgursen/liquid-glass.git "$pin"
git -C "$tmp" checkout -q "$pin" -- src/components/liquid-glass LICENSE
mkdir "$tmp/vendor" "$tmp/scripts"
mv "$tmp/src/components/liquid-glass" "$tmp/vendor/"
mv "$tmp/LICENSE" "$tmp/vendor/liquid-glass/"
cp scripts/patch-vendor.py "$tmp/scripts/"
python3 -I "$tmp/scripts/patch-vendor.py"
diff -ru --exclude=UPSTREAM.md "$tmp/vendor/liquid-glass" vendor/liquid-glass
