#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
kind=cadangan
if [[ "${1:-}" == "--login" ]]; then
  kind=login
elif (( $# )); then
  exit 1
fi
IFS= read -r -s -p "Kata sandi $kind baru (minimal 12 karakter): " first </dev/tty
printf '\n'
IFS= read -r -s -p 'Ulangi kata sandi: ' second </dev/tty
printf '\n'
if [[ "$first" != "$second" ]]; then
  echo 'Kata sandi tidak cocok. Tidak ada perubahan.' >&2
  exit 1
fi
printf '%s' "$first" | node scripts/backup-password.js "${1:-}"
