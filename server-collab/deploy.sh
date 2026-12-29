#!/usr/bin/env bash
# One-command deploy on a fresh temporary cloud server (Ubuntu/Debian).
set -euo pipefail
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
cd "$(dirname "$0")"
if grep -q change-me-before-use docker-compose.yml; then
  TOKEN=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  sed -i "s/change-me-before-use/$TOKEN/" docker-compose.yml
  echo "Admin token (save it): $TOKEN"
fi
docker compose up -d --build
echo "Open http://<server-IP>:3000  (import project first, see README)"
