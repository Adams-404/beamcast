# Beamcast GitHub Issues Breakdown

This document lists the foundational GitHub issues created for tracking the development of Beamcast.

### Issue 1: [Research & Architecture] Document Screego analysis and Beamcast LAN-first design
- **Labels**: `documentation`, `research`, `milestone-1`
- **Description**: Analyze Screego's WebRTC signaling, STUN/TURN, room architecture, and list weaknesses for offline LAN presentations. Define Beamcast's architecture, tech stack, and neo-brutalism light theme specifications.

### Issue 2: [Backend] Network interface auto-detection and terminal QR code generator
- **Labels**: `backend`, `networking`, `milestone-1`
- **Description**: Implement network interface detection in Go. Automatically discover the primary active LAN IPv4 address (skipping loopback, docker, veth, and bridge interfaces). Generate and print an ASCII QR code and clean URLs to stdout on launch. Include firewall preflight check and helpful guidance.

### Issue 3: [Backend] In-memory Room Hub and WebSocket signaling protocol
- **Labels**: `backend`, `signaling`, `milestone-1`
- **Description**: Build a concurrent, thread-safe room manager in Go. Support room lifecycle, viewer tracking, ping/pong heartbeats, and WebRTC signaling exchange (`offer`, `answer`, `candidate`, `viewer-count`, `stream-status`).

### Issue 4: [Frontend] Neo-Brutalism design system & Tailwind setup
- **Labels**: `frontend`, `ui/ux`, `milestone-1`
- **Description**: Setup React + Vite + TypeScript with Tailwind CSS. Implement neo-brutalism aesthetic featuring paper milk background (`#FAF7F2`), bold 2-3px black borders, block shadows, high-contrast typography, and radiant cobalt / safety amber accents.

### Issue 5: [Frontend] Host Dashboard with big QR code, live counter, and screen capture
- **Labels**: `frontend`, `host`, `milestone-1`
- **Description**: Build presenter view with friendly room name generator, 1-click "Start Sharing" button using `getDisplayMedia`, huge scannable QR code for students, live viewer counter badge, and secure context detection (`localhost`/`https`).

### Issue 6: [Frontend] Zero-click Viewer page with auto-play and reconnect
- **Labels**: `frontend`, `viewer`, `milestone-1`
- **Description**: Build viewer interface at `/r/:roomName`. Zero-click instant video playback, mobile-first layout, fullscreen toggle, "waiting for presenter" status screen, and robust auto-reconnect on network drops.

### Issue 7: [Build & Embed] Single static binary with embedded frontend
- **Labels**: `build`, `packaging`, `milestone-1`
- **Description**: Use Go's `//go:embed` to embed the compiled Vite frontend inside the Go binary. Implement cross-compilation script for `linux-amd64` and `linux-arm64`. Provide smoke test script to verify endpoints.

### Issue 8: [Milestone 2] Pion WebRTC SFU for 50+ concurrent viewers
- **Labels**: `webrtc`, `sfu`, `milestone-2`, `scaling`
- **Description**: Implement Pion-based Selective Forwarding Unit (SFU) mode. Presenter sends a single RTP stream to Beamcast server; server forwards packets to all connected viewers without re-encoding, enabling 50+ students on a single laptop Wi-Fi.
