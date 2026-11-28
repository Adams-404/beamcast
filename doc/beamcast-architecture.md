# Beamcast Architecture and Design Specification

## 1. Vision and Goals
Beamcast is a self-hosted, offline-first LAN screen-sharing tool designed specifically for presenters, educators, and speakers presenting to groups (e.g., 50 students) over local Wi-Fi with no internet, no projector, and no external cloud dependencies.

Key pillars:
- **Zero Config**: Run with `./beamcast` without flags. Automatically selects the active LAN interface (filtering out Docker, bridges, veth, loopbacks), outputs clean URLs and an ASCII QR code in the terminal.
- **Neo-Brutalism Light UI**: Fresh, energetic aesthetic. Paper milk background (`#FAF7F2`), bold 2-3px solid borders (`#000000`), hard offset drop-shadows, high-contrast typography, and vibrant electric accents (Radiant Cobalt `#2563EB` and Safety Amber `#FF5E1E`).
- **High-Impact Host View**: Giant scannable QR code for the audience, live real-time viewer count, instant display capture with secure context detection.
- **Zero-Friction Mobile Viewer**: Scan QR -> immediately view stream. No logins, no prompts, auto-reconnect on packet loss or Wi-Fi hiccups.
- **Architected for Scale (SFU Ready)**: Milestone 1 provides bulletproof P2P LAN sharing; Milestone 2 introduces an integrated SFU forwarder powered by Pion to effortlessly stream to 50+ viewers from one laptop.

---

## 2. High-Level Architecture Diagram

```
+-----------------------------------------------------------------------------------+
| Presenter Laptop                                                                  |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Presenter Browser (Secure Context: http://localhost:8080)                   |  |
|  | - Screen Capture (navigator.mediaDevices.getDisplayMedia)                   |  |
|  | - Controls: Stream Start/Stop, FPS/Resolution Preset, Big QR Display        |  |
|  | - Real-time Viewer Counter                                                  |  |
|  +---------------------------------------+-------------------------------------+  |
|                                          | WebSocket Signaling                    |
|                                          | (Offers, ICE, Presence)                |
|                                          v                                        |
|  +-----------------------------------------------------------------------------+  |
|  | Beamcast Single Static Binary (Go)                                          |  |
|  |                                                                             |  |
|  |  +---------------------------+  +----------------------------------------+  |  |
|  |  | Web & Asset Server        |  | Room & Presence Hub                    |  |  |
|  |  | - Embedded React UI       |  | - Clean routes: /r/:room               |  |  |
|  |  | - Local IP Detection      |  | - Viewer tracking & ping/pong          |  |  |
|  |  | - Terminal QR generator   |  | - Fallback & graceful waiting rooms    |  |  |
|  |  +---------------------------+  +----------------------------------------+  |  |
|  |                                                                             |  |
|  |  +-----------------------------------------------------------------------+  |  |
|  |  | WebRTC Engine (Pion)                                                  |  |  |
|  |  | - Milestone 1: P2P LAN Signaling Broker (Direct host candidates)      |  |  |
|  |  | - Milestone 2: Integrated SFU (1 Upload -> N Viewers RTP Fanout)       |  |  |
|  |  +-----------------------------------------------------------------------+  |  |
|  +---------------------------------------+-------------------------------------+  |
+------------------------------------------|----------------------------------------+
                                           | Local Wi-Fi (Offline LAN)
                                           v
         +---------------------------------+---------------------------------+
         |                                 |                                 |
         v                                 v                                 v
+------------------+              +------------------+              +------------------+
| Viewer 1 (Phone) |              | Viewer 2 (Laptop)|              | Viewer 50 (Phone)|
| /r/present-demo  |              | /r/present-demo  |              | /r/present-demo  |
| Auto-play stream |              | Auto-play stream |              | Auto-play stream |
| Mobile Fullscreen|              | Desktop View     |              | Auto-reconnect   |
+------------------+              +------------------+              +------------------+
```

---

## 3. Component Breakdown

### 3.1 Network Discovery & Terminal Display
- **Network Interface Selection**:
  - Scans system interfaces using Go's `net.Interfaces()`.
  - Filters out loopbacks (`127.0.0.1`), down interfaces, Docker bridges (`docker0`, `br-*`), libvirt, and veth devices.
  - Prioritizes active Wi-Fi (`wl*`, `en*`, `eth*`) interfaces having private IPv4 addresses (`192.168.x.x`, `10.x.x.x`, `172.16-31.x.x`).
- **Terminal Presentation**:
  - Emits an ASCII QR code directly in the terminal pointing to the default room or landing page.
  - Displays clear host URL (`http://localhost:8080`) and viewer LAN URL (`http://192.168.x.y:8080`).
  - Pre-flight checks common firewall ports and displays simple firewall advice if incoming traffic appears restricted.

### 3.2 Backend Service (Go)
- **HTTP / WebSocket Server**:
  - Standard Go HTTP server with `gorilla/websocket` or `nhooyr/websocket`.
  - Serves static assets embedded with Go 1.16+ `//go:embed dist/*`.
  - SPA fallback route ensures `/r/*` and clean URLs load the React application.
- **Signaling Hub**:
  - Manages rooms in-memory with thread-safe synchronized maps.
  - Broadcasts room presence, viewer count increments/decrements, and stream active state.
  - Relays WebRTC signaling payloads (`join`, `offer`, `answer`, `candidate`, `leave`, `stream-status`).
- **WebRTC Implementation (Pion)**:
  - LAN-first ICE configuration: direct host candidates gathered from local network adapters.
  - Milestone 1: P2P signaling routing with direct peer connection.
  - Milestone 2: Server-side SFU where the presenter publishes a single track to Pion, and Pion clones packets to all subscriber `PeerConnection`s without CPU-heavy transcoding.

### 3.3 Frontend Application (React, Vite, TypeScript, Tailwind)
- **Design System: Neo-Brutalism (Light Milk Theme)**:
  - Base Milk Paper: `#FAF7F2` (soft warm paper) and `#FFFFFF` (card surfaces).
  - Borders: Bold black `border-2 border-black` or `border-3 border-black`.
  - Shadows: Crisp block shadows `shadow-[4px_4px_0px_0px_#000]` and `active:translate-x-0.5 active:translate-y-0.5`.
  - Typography: Crisp sans-serif with bold headings, badges, and uppercase accents.
  - Palette:
    - Primary Accent: Radiant Cobalt (`#2563EB`)
    - Action Accent: Safety Orange / Amber (`#FF5E1E`)
    - Success: Fresh Lime Green (`#16A34A` / `#22C55E`)
    - Alert: Bold Crimson (`#DC2626`)
- **Host View**:
  - Room name selector with instant random friendly room generator (`swift-fox`, `bright-star`, etc.).
  - Big "Start Sharing" action button.
  - Giant high-contrast scannable QR code component for the room URL.
  - Huge live viewer count badge that pulses when students connect.
  - Stream quality controls: 1080p @ 15fps (default for crisp text/slides), 720p @ 30fps (fluid motion).
  - Secure context banner with instant helper copy if opened outside localhost/TLS.
- **Viewer View**:
  - Clean URL: `/r/:roomName`.
  - Direct video player with auto-play, muted audio defaults, and instant fullscreen toggle.
  - Animated "Waiting for presenter to share..." state with room pulse indicator.
  - Built-in reconnection logic with exponential backoff on Wi-Fi drops.
- **Invalid / Empty Room Handler**:
  - Clear message: "This room is currently empty or has ended", with a 1-click button to create or join an active room.

---

## 4. Secure Context Strategy
Screen capture API `navigator.mediaDevices.getDisplayMedia` requires a Secure Context:
1. **Localhost Mode**: The presenter connects via `http://localhost:8080`. Browsers treat `localhost` as a Secure Context over plain HTTP.
2. **Optional Auto-TLS Mode**: An integrated flag or env variable (`--https` or `BEAMCAST_HTTPS=true`) can generate an on-the-fly self-signed TLS certificate so presenters can also capture if presenting from a secondary LAN machine.
3. **UI Guard**: If the presenter attempts to click "Start Sharing" from an insecure context (e.g., non-localhost HTTP), the UI clearly flags the issue and provides a 1-click copy link to `http://localhost:8080`.

---

## 5. Milestone Plan

- **Milestone 1**: Core End-to-End LAN Sharing
  - LAN interface auto-detection and terminal QR code.
  - Room management with clean `/r/:room` URLs.
  - Neo-brutalism UI (Light milk theme, host dashboard, viewer player).
  - WebSocket signaling and P2P WebRTC sharing.
  - Zero-click mobile playback and auto-reconnect.
  - Single static Go binary embedding the compiled Vite frontend.

- **Milestone 2**: SFU Scale Engine (50+ Students)
  - Go Pion SFU implementation: presenter uploads 1 video track to the server.
  - Server forwards RTP packets to 50+ viewer connections.
  - Resolution and frame rate optimization for code and presentation slides (1080p @ 15fps default).
  - Viewer performance telemetry and network health display.
