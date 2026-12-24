#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

FAKETIME_LIB="/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1"
if [[ ! -f "${FAKETIME_LIB}" ]]; then
  echo "libfaketime이 필요합니다." >&2
  exit 1
fi

run_case() {
  local stamp="$1"
  local lock_case="$2"
  echo "clock ${stamp} UTC / case ${lock_case}"
  # JVM은 date -s를 보지 않으므로 libfaketime으로 request.time을 고정한다.
  LD_PRELOAD="${FAKETIME_LIB}" \
  FAKETIME="${stamp}" \
  FAKETIME_DONT_FAKE_MONOTONIC=1 \
  SATURDAY_LOCK_CASE="${lock_case}" \
  npx firebase emulators:exec --only firestore --project demo-awana "tsx tests/firestore.saturday-lock.rules.test.ts"
}

# 토요일 00:00 KST = 금요일 15:00 UTC
run_case "2026-12-25 15:00:00" saturday_start
# 토요일 23:59:59 KST = 토요일 14:59:59 UTC
run_case "2026-12-26 14:59:59" saturday_end
# 일요일 00:00 KST = 토요일 15:00 UTC
run_case "2026-12-26 15:00:00" sunday_start
# 금요일 23:59:59 KST = 금요일 14:59:59 UTC
run_case "2026-12-25 14:59:59" friday_end
