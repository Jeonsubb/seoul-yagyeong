#!/bin/sh
# 컨테이너 시작 스크립트.
#   ROLE=app (기본)   : 마이그레이션 → 샘플 스냅샷 적재(DB가 비었을 때) → 예시 데이터 시드(선택) → 웹 서버
#   ROLE=collector    : 수집기 루프
set -e
cd /app

if [ "${ROLE:-app}" = "collector" ]; then
  echo "[entrypoint] 수집기를 시작합니다."
  exec node_modules/.bin/tsx src/collector/main.ts
fi

echo "[entrypoint] DB 마이그레이션을 적용합니다."
node_modules/.bin/prisma migrate deploy

echo "[entrypoint] 공공데이터가 비어 있으면 샘플 스냅샷을 적재합니다."
node_modules/.bin/tsx src/collector/main.ts --bootstrap

if [ "${SEED_ON_START:-true}" != "false" ]; then
  echo "[entrypoint] 예시 데이터를 확인합니다."
  node_modules/.bin/tsx prisma/seed.ts --if-empty
fi

echo "[entrypoint] 웹 서버를 시작합니다."
exec node_modules/.bin/next start -p "${PORT:-3000}" -H 0.0.0.0
