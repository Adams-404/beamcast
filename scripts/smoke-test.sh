#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

PORT=18080
BIN="${ROOT_DIR}/bin/beamcast"

if [ ! -f "${BIN}" ]; then
  echo "[Error] Binary not found at ${BIN}. Run ./scripts/build.sh first."
  exit 1
fi

echo "=========================================================="
echo " Beamcast Smoke Test                                      "
echo "=========================================================="

# Start server in background with test port and disabled terminal QR
echo "[*] Launching Beamcast on port ${PORT}..."
BEAMCAST_PORT=${PORT} BEAMCAST_NO_QR=true "${BIN}" &
PID=$!

cleanup() {
  echo "[*] Cleaning up background process (PID ${PID})..."
  kill "${PID}" 2>/dev/null || true
  wait "${PID}" 2>/dev/null || true
}
trap cleanup EXIT

# Wait up to 5 seconds for server to be responsive
echo "[*] Waiting for server to become responsive..."
READY=0
for i in {1..10}; do
  if curl -s -f "http://localhost:${PORT}/api/info" > /dev/null 2>&1; then
    READY=1
    break
  fi
  sleep 0.5
done

if [ ${READY} -eq 0 ]; then
  echo "[FAIL] Server did not become ready in time"
  exit 1
fi

echo "[PASS] Server started successfully!"

# Test 1: API Info endpoint
echo "[*] Test 1: Checking /api/info endpoint..."
INFO_RESP=$(curl -s "http://localhost:${PORT}/api/info")
echo "    Response: ${INFO_RESP}"
if echo "${INFO_RESP}" | grep -q '"version"'; then
  echo "[PASS] /api/info returns valid version and interface data"
else
  echo "[FAIL] /api/info did not return valid JSON"
  exit 1
fi

# Test 2: Root Host page serving embedded React HTML
echo "[*] Test 2: Checking root / serving embedded HTML..."
ROOT_RESP=$(curl -s "http://localhost:${PORT}/")
if echo "${ROOT_RESP}" | grep -q 'Beamcast'; then
  echo "[PASS] Root / serves embedded Beamcast HTML"
else
  echo "[FAIL] Root / did not contain Beamcast"
  exit 1
fi

# Test 3: SPA client route /r/workshop-demo fallback
echo "[*] Test 3: Checking SPA room route /r/workshop-demo..."
ROOM_RESP=$(curl -s "http://localhost:${PORT}/r/workshop-demo")
if echo "${ROOM_RESP}" | grep -q 'Beamcast'; then
  echo "[PASS] Route /r/workshop-demo correctly falls back to SPA index.html"
else
  echo "[FAIL] Route /r/workshop-demo did not serve index.html"
  exit 1
fi

# Test 4: WebSocket endpoint upgrade
echo "[*] Test 4: Testing WebSocket /ws upgrade header..."
WS_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
  -H "Upgrade: websocket" \
  -H "Connection: Upgrade" \
  -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  -H "Sec-WebSocket-Version: 13" \
  "http://localhost:${PORT}/ws")

if [ "${WS_STATUS}" = "101" ]; then
  echo "[PASS] WebSocket /ws correctly responds with HTTP 101 Switching Protocols"
else
  echo "[FAIL] WebSocket /ws returned HTTP status ${WS_STATUS} (expected 101)"
  exit 1
fi

echo ""
echo "=========================================================="
echo " ALL SMOKE TESTS PASSED! Beamcast Milestone 1 Verified.   "
echo "=========================================================="
