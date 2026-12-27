#!/usr/bin/env bash
# Runs the Worker locally against a mock Claude API and checks access codes and plan limits.
# Needs: npm install (wrangler is a dev dependency). Touches only local state in .wrangler/.
set -euo pipefail
cd "$(dirname "$0")/.."
export WRANGLER_SEND_METRICS=false
npx wrangler d1 migrations apply admitra --local >/dev/null
OUT=$(node scripts/new-customer.mjs "Local Test" starter)
CODE=$(echo "$OUT" | sed -n 's/.*: \([A-Z0-9-]*\)$/\1/p' | head -1)
npx wrangler d1 execute admitra --local --command "$(echo "$OUT" | sed -n 's/^SQL: //p')" >/dev/null
printf 'ANTHROPIC_API_KEY=test-key\nANTHROPIC_BASE_URL=http://127.0.0.1:9911\n' > .dev.vars
node tests/mock/anthropic-mock.mjs ok & MOCK=$!
npx wrangler dev --local --port 8788 --ip 127.0.0.1 >/tmp/admitra-wrangler.log 2>&1 & DEV=$!
trap 'kill $MOCK $DEV 2>/dev/null; rm -f .dev.vars' EXIT
for _ in $(seq 30); do curl -sf 127.0.0.1:8788/api/health >/dev/null && break; sleep 1; done
B='{"business":"Local Test","offer":"Family pack for four","price":"799"}'
check() { if echo "$2" | grep -q "$3"; then echo "ok   $1"; else echo "FAIL $1: $2"; exit 1; fi; }
check "health asks for a code" "$(curl -s 127.0.0.1:8788/api/health)" '"access":"code"'
check "wrong code is refused" "$(curl -s -X POST -H 'x-access-code: AAAA-BBBB-CCCC-DDDD' 127.0.0.1:8788/api/generate -d "$B")" "isn't valid"
check "pack is written" "$(curl -s -X POST -H "x-access-code: $CODE" 127.0.0.1:8788/api/generate -d "$B")" '"used":1'
check "usage is counted" "$(curl -s -H "x-access-code: $CODE" 127.0.0.1:8788/api/usage)" '"used":1,"limit":30'
echo "all Worker checks passed"
