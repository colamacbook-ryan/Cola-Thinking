#!/usr/bin/env bash
# Auto-update Cola-Thinking trên VPS: kéo code mới từ GitHub rồi build lại.
# Chạy tay hoặc gắn cron (*/5 * * * *). Cần: git, docker compose, file .env trên VPS.
# Chỉ build lại khi main có commit mới HOẶC cây làm việc trên VPS lệch so với
# HEAD (ví dụ code được đưa lên VPS bằng rsync — lúc đó HEAD đã bằng origin/main
# nên chỉ so HEAD sẽ báo "đã mới nhất" mà không build lại; bài học 04/12).
# Migrate chạy dưới root vì file drizzle trong image thuộc root còn app chạy
# dưới user app.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch --quiet origin main
BEFORE=$(git rev-parse HEAD)
AFTER=$(git rev-parse origin/main)
# Cây bẩn = file đã track bị sửa/xóa hoặc có file mới chưa commit.
# File .env đã nằm trong .gitignore nên không bị tính là bẩn.
if [ -n "$(git status --porcelain)" ]; then
  DIRTY=1
else
  DIRTY=0
fi
if [ "$BEFORE" = "$AFTER" ] && [ "$DIRTY" = "0" ]; then
  echo "Cola-Thinking da moi nhat ($BEFORE)."
  exit 0
fi
if [ "$BEFORE" != "$AFTER" ]; then
  git pull --ff-only origin main
else
  echo "Canh bao: cay lam viec lech so voi HEAD ($BEFORE) — build lai theo file hien co, khong pull."
fi
docker compose up -d --build
docker compose exec -T -u root app npx drizzle-kit migrate || echo "Canh bao: migrate that bai — kiem tra DATABASE_URL roi chay tay: docker compose exec -T -u root app npx drizzle-kit migrate"
echo "Cola-Thinking da cap nhat len $(git rev-parse --short HEAD)."
