#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
site=/etc/nginx/sites-available/bagus-bakery-https
enabled=/etc/nginx/sites-enabled/bagus-bakery-https
if [[ "$(readlink -f "$enabled")" != "$site" ]] || ! sudo grep -Fq 'proxy_pass http://127.0.0.1:5055;' "$site"; then
  echo 'Konfigurasi Nginx Bagus Bakery tidak sesuai. Tidak ada perubahan.'
  exit 1
fi
sudo nginx -t
pm2 describe bagus-bakery >/dev/null
bash scripts/setup-backup.sh --login
pm2 restart bagus-bakery

# Only retire the browser prompt after the application enforces authentication.
ready=false
for attempt in {1..15}; do
  if [[ "$(curl --max-time 2 -s -o /dev/null -w '%{http_code}' http://127.0.0.1:5055/api/sales)" == 401 ]] &&
    curl --max-time 2 -fsS http://127.0.0.1:5055/ | grep -q 'src="/login.js"'; then
    ready=true
    break
  fi
  sleep 1
done
if [[ "$ready" != true ]]; then
  echo 'Login aplikasi belum aktif. Konfigurasi Nginx tetap dipertahankan.'
  exit 1
fi
if sudo grep -Eq '^[[:space:]]*auth_basic[[:space:]]+"Bagus Bakery";' "$site"; then
  copy="$site.bak-$(date +%Y%m%d-%H%M%S)"
  sudo cp -p "$site" "$copy"
  echo "Cadangan konfigurasi: $copy"
  rollback() {
    sudo cp -p "$copy" "$site"
    sudo nginx -t && sudo systemctl reload nginx
  }
  trap rollback ERR
  sudo sed -i -E '/^[[:space:]]*auth_basic[[:space:]]+"Bagus Bakery";/d; /^[[:space:]]*auth_basic_user_file[[:space:]]+\/etc\/nginx\/bagus-bakery\.htpasswd;/d' "$site"
  sudo nginx -t
  sudo systemctl reload nginx
  trap - ERR
fi
echo 'Login aplikasi aktif. Buka halaman HTTPS Bagus Bakery dan masuk sebagai bakery.'
