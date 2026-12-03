#!/usr/bin/env bash
# Auto-update Cola-Thinking trên VPS: kéo code mới từ GitHub rồi build lại.
# Chạy tay hoặc gắn cron. Cần: git, docker compose, file .env trên VPS.
# Chỉ build lại khi main có commit mới. Migrate chạy dưới root vì file
# drizzle trong image thuộc root còn app chạy dưới user app.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch --quiet origin main
BEFORE=$(git rev-parse HEAD)
AFTER=$(git rev-parse origin/main)
if [ "$BEFORE" = "$AFTER" ]; then echo "Cola-Thinking da moi nhat ($BEFORE)."; exit 0; fi
git pull --ff-only origin main
docker compose up -d --build
docker compose exec -T -u root app npx drizzle-kit migrate || echo "Canh bao: migrate that bai — kiem tra DATABASE_URL roi chay tay: docker compose exec -T -u root app npx drizzle-kit migrate"
echo "Cola-Thinking da cap nhat len $(git rev-parse --short HEAD)."
