#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

# Resolve Go binary: check local project .tools first, then PATH
if [ -x "${ROOT_DIR}/.tools/go/bin/go" ]; then
  GO_BIN="${ROOT_DIR}/.tools/go/bin/go"
else
  GO_BIN="$(which go 2>/dev/null || echo "go")"
fi

echo "=========================================================="
echo " Building Beamcast (Frontend + Go Static Single Binaries) "
echo "=========================================================="

echo "[1/3] Building TypeScript & React frontend with Vite..."
cd "${ROOT_DIR}/web"
npm run build

echo "[2/3] Compiling Go static binaries..."
cd "${ROOT_DIR}"
mkdir -p bin

# Build linux-amd64
echo " -> Compiling for linux-amd64..."
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 "${GO_BIN}" build -ldflags="-s -w" -o "${ROOT_DIR}/bin/beamcast-linux-amd64" ./cmd/beamcast

# Build linux-arm64
echo " -> Compiling for linux-arm64..."
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 "${GO_BIN}" build -ldflags="-s -w" -o "${ROOT_DIR}/bin/beamcast-linux-arm64" ./cmd/beamcast

# Create default binary symlink or copy for local host
HOST_ARCH="$(uname -m)"
if [ "${HOST_ARCH}" = "aarch64" ] || [ "${HOST_ARCH}" = "arm64" ]; then
  cp "${ROOT_DIR}/bin/beamcast-linux-arm64" "${ROOT_DIR}/bin/beamcast"
else
  cp "${ROOT_DIR}/bin/beamcast-linux-amd64" "${ROOT_DIR}/bin/beamcast"
fi
chmod +x "${ROOT_DIR}/bin/beamcast"*

echo "[3/3] Build complete!"
ls -lh "${ROOT_DIR}/bin"
echo ""
echo "Run with: ./bin/beamcast"
