# Beamcast

> **LAN-First Screen Sharing for Presentations and Classrooms**
> 
> Share your laptop screen with 50+ students over local Wi-Fi with zero internet, no projector, no cloud accounts, and no configuration flags. Ships as a single self-contained binary with an embedded Neo-Brutalism light-theme web interface.

---

## Overview

Beamcast is built for speakers, workshop instructors, and university lecturers presenting in environments with no projector and spotty or nonexistent internet. Everyone connects to the same local Wi-Fi or mobile hotspot, scans a giant QR code from the presenter's screen or terminal, and watches the live stream directly inside their mobile or laptop browser with zero clicks and sub-second latency.

Unlike general-purpose remote screen-sharing tools like Screego that require public IPs, STUN/TURN port ranges, and complex configuration, Beamcast is **100% offline-first and LAN-optimized**.

---

## Key Features

- **Zero-Config Launch**: Run `./beamcast` with no arguments. It automatically detects your active Wi-Fi / Ethernet interface, skips virtual bridges and Docker containers, prints clean URLs, and renders an ASCII QR code in your terminal.
- **Neo-Brutalism Light UI**: Designed with high legibility. Features a warm paper-milk background (`#FAF7F2`), crisp black borders (`border-2 border-black`), offset drop-shadows, and high-visibility cobalt and orange accents.
- **Presenter Dashboard**: Features a giant scannable QR code visible from across the room, a real-time live student counter, 1-click screen capture, resolution/FPS presets (1080p @ 15 fps default for crisp text and slides), and secure context detection.
- **Zero-Friction Mobile Viewer**: Students open clean URLs like `/r/workshop-demo`. Video starts immediately without clicking play, defaults to clean audio, includes a mobile fullscreen button, and automatically reconnects if Wi-Fi blips.
- **Clean Friendly Routing**: Simple, intuitive room links (`/r/:roomName`) with friendly generated room names (`swift-fox`, `bright-star`). No ugly query parameters. Unassigned or empty rooms display a helpful waiting room, never a blank screen.
- **Localhost and Secure Context Guard**: Modern browsers require HTTPS or `localhost` to allow screen capture (`getDisplayMedia`). Beamcast clearly alerts presenters to run the host dashboard from `http://localhost:8080` while audience members connect over LAN `http://192.168.x.x:8080`. Optional auto-generated TLS is available.
- **Single Static Binary**: The Go backend embeds the entire compiled TypeScript/React frontend (`//go:embed dist/*`). Cross-compiles into a standalone binary with zero external runtime dependencies.
- **Designed for Scale (SFU Architecture)**: Milestone 1 delivers reliable LAN P2P sharing; Milestone 2 introduces an integrated Pion-powered Selective Forwarding Unit (SFU) so the presenter uploads just 1 stream to the server, which fans out RTP packets to 50+ viewers over local Wi-Fi.

---

## Architecture

```
+-----------------------------------------------------------------------------------+
| Presenter Laptop                                                                  |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | Presenter Browser (Secure Context: http://localhost:8080)                   |  |
|  | - Screen Capture (navigator.mediaDevices.getDisplayMedia)                   |  |
|  | - Controls: Stream Start/Stop, FPS/Resolution Preset, Big QR Display        |  |
|  | - Real-time Live Viewer Counter                                             |  |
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

## Quick Start

### 1. Download or Build the Binary
```bash
# Clone the repository
git clone https://github.com/Adams-404/beamcast.git
cd beamcast

# Build everything into a single binary
./scripts/build.sh
```

### 2. Run with Zero Flags
```bash
./bin/beamcast
```

Output:
```text
  ____  _____    _    __  __  ____    _    ____ _____ 
 | __ )| ____|  / \  |  \/  |/ ___|  / \  / ___|_   _|
 |  _ \|  _|   / _ \ | |\/| | |     / _ \ \___ \ | |  
 | |_) | |___ / ___ \| |  | | |___ / ___ \ ___) || |  
 |____/|_____/_/   \_\_|  |_|\____/_/   \_\____/ |_|  

 [✓] Auto-detected active LAN IP: 192.168.1.84 (interface wlan0)
 [✓] Localhost Presenter URL:     http://localhost:8080
 [✓] Audience LAN URL:            http://192.168.1.84:8080

 Scan to connect from phone or tablet:
 [ASCII QR CODE]

 Listening on :8080 ...
```

### 3. Start Presenting
1. Open `http://localhost:8080` on your laptop.
2. Click **Start Sharing** and select the screen, window, or slide deck to broadcast.
3. Have students scan the QR code on your screen or open `http://192.168.1.84:8080/r/your-room`.

---

## Configuration Reference

Beamcast adopts "convention over configuration", every option has a sensible default and works without flags. Environment variables and CLI flags can override defaults if needed:

| Flag | Environment Variable | Default | Description |
| :--- | :--- | :--- | :--- |
| `--port` | `BEAMCAST_PORT` | `8080` | Port for the HTTP and WebSocket server. |
| `--host` | `BEAMCAST_HOST` | `0.0.0.0` | Bind address (use `0.0.0.0` to listen on all interfaces). |
| `--interface` | `BEAMCAST_INTERFACE` | *(auto)* | Specific network interface name to bind or advertise (e.g., `wlan0`). |
| `--room` | `BEAMCAST_DEFAULT_ROOM` | `presentation` | Default room name suggested to the host. |
| `--https` | `BEAMCAST_HTTPS` | `false` | Enable HTTPS with an automatically generated self-signed TLS certificate. |
| `--cert` | `BEAMCAST_TLS_CERT` | `""` | Path to custom TLS certificate file. |
| `--key` | `BEAMCAST_TLS_KEY` | `""` | Path to custom TLS private key file. |
| `--no-qr` | `BEAMCAST_NO_QR` | `false` | Disable ASCII QR code printing in the terminal. |

---

## Non-Obvious Decisions Explained

1. **Why No STUN or TURN by Default?**
   STUN and TURN servers exist to traverse NAT routers when connecting clients across different home or corporate networks over the WAN. In an offline classroom or conference hall where all laptops and phones are connected to the same Wi-Fi network, WebRTC direct host candidates (`192.168.x.x`) connect directly with minimal latency and zero relay overhead.
2. **Why Neo-Brutalism in a Light Theme?**
   Dim conference rooms and classrooms with sunlight wash out low-contrast dark themes. Neo-brutalism with a paper-milk background (`#FAF7F2`) and thick black borders (`#000000`) provides optimal readability from a distance, strong contrast on mobile screens outdoors, and unmistakable button affordance for non-technical users.
3. **Why 1080p @ 15 fps Default for Presentations?**
   Video games require 60 fps; code editors, terminal sessions, and slide decks require crisp fonts and low bandwidth. 15 fps reduces Wi-Fi bandwidth consumption by 75% compared to 60 fps while delivering razor-sharp text clarity with no compression artifacts.
4. **Why Localhost for the Presenter?**
   All modern browsers enforce the W3C Secure Context specification: screen capture via `navigator.mediaDevices.getDisplayMedia` is strictly disabled over plain HTTP, EXCEPT on `http://localhost`. Directing presenters to open `localhost` lets them capture screens on plain HTTP without prompting browser security warnings or invalid certificate dialogs.

---

## Troubleshooting

### "Screen capture is blocked by your browser"
- **Cause**: Screen sharing requires a Secure Context. You are likely accessing the host dashboard via the LAN IP (`http://192.168.x.x:8080`) over plain HTTP.
- **Fix**: Open `http://localhost:8080` on the laptop sharing the screen. Alternatively, start Beamcast with `--https` to serve over TLS.

### Students cannot reach the server URL
- **Check 1 (Firewall)**: Ensure your laptop OS allows incoming TCP connections on port 8080.
  - Linux (UFW): `sudo ufw allow 8080/tcp`
  - Linux (firewalld): `sudo firewall-cmd --add-port=8080/tcp`
  - macOS: System Settings -> Network -> Firewall -> Allow incoming connections for Beamcast.
- **Check 2 (Client Isolation / AP Isolation)**: Some enterprise or hotel Wi-Fi networks enable "Client Isolation" to prevent devices on the same Wi-Fi from talking to each other.
  - **Fix**: Turn on a personal mobile Wi-Fi hotspot on your phone or laptop. Connect your laptop and audience devices to the hotspot. Beamcast requires zero internet, so hotspot data usage is zero!

### Stream disconnects when phone screen locks
- **Behavior**: Mobile operating systems pause WebSockets and WebRTC connections when the screen is locked to conserve battery.
- **Fix**: When the student unlocks their device, Beamcast's built-in reconnection handler automatically reconnects to the stream within 1-2 seconds.

---

## Project Structure

```text
beamcast/
├── cmd/
│   └── beamcast/              # Main Go entry point
├── internal/
│   ├── network/               # LAN IP auto-detection, QR generation, firewall checks
│   ├── server/                # HTTP server, embedded frontend handler, SPA router
│   ├── signaling/             # Concurrent room hub, WebSocket handler, presence
│   └── sfu/                   # Pion WebRTC SFU engine (Milestone 2)
├── web/                       # React + TypeScript + Vite frontend
│   ├── src/
│   │   ├── components/        # Neo-brutalism UI components (QR, Counter, Player)
│   │   ├── pages/             # Host dashboard, Viewer page, 404/Empty room
│   │   └── hooks/             # WebRTC and WebSocket custom hooks
│   └── tailwind.config.js     # Neo-brutalism light theme configuration
├── scripts/                   # Build and smoke test scripts
└── doc/                       # Architecture specs and research notes
```

---

## License

MIT License. Designed and built with original code for local-first education and presentations.
