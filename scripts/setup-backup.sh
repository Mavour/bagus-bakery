#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
IFS= read -r -s -p 'Kata sandi cadangan baru (minimal 12 karakter): ' first </dev/tty
printf '\n'
IFS= read -r -s -p 'Ulangi kata sandi: ' second </dev/tty
printf '\n'
if [[ "$first" != "$second" ]]; then
  echo 'Kata sandi tidak cocok. Tidak ada perubahan.' >&2
  exit 1
fi
printf '%s' "$first" | node scripts/backup-password.js
