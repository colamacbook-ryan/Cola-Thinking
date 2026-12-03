#!/usr/bin/env bash
# Auto-update Cola-Thinking trên VPS: kéo code mới từ GitHub rồi build lại.
# Chạy tay hoặc gắn cron. Cần: git, docker compose, file .env trên VPS.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only origin main
docker compose up -d --build
docker compose exec -T app npx drizzle-kit migrate || echo "Canh bao: migrate that bai — kiem tra DATABASE_URL roi chay tay: docker compose exec app npx drizzle-kit migrate"
echo "Cola-Thinking da cap nhat xong."
