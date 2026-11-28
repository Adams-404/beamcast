# Screego Architecture and Comparative Analysis

## 1. Executive Summary

Screego (github.com/screego/server) is an open-source, self-hosted screen-sharing tool designed primarily for remote developers collaborating over the Internet. It combines an HTTP web server, a custom WebSocket signaling protocol, and an embedded STUN/TURN server inside a single Go binary with an embedded web client.

While effective for multi-user remote collaboration over WAN, Screego has significant friction points and architectural mismatch when deployed in an offline, LAN-only classroom or presentation environment (e.g., a teacher or speaker sharing a screen with 50 students over local Wi-Fi with no internet connection).

---

## 2. How Screego Works

### 2.1 Signaling Protocol
- Uses WebSockets to establish a duplex communication channel between participants and the server.
- Messages are formatted as JSON payloads with event types such as:
  - `hostoffer` and `clientanswer` for exchanging WebRTC SDP (Session Description Protocol) handshakes.
  - `hostice` and `clientice` for trickling ICE (Interactive Connectivity Establishment) candidates.
- Rooms act as logical hubs in Go memory. A room is created when a host enters with a room ID, and viewers subscribe to the room's stream.

### 2.2 WebRTC Flow
- Default mode: Peer-to-peer (P2P) mesh. The presenter establishes an independent WebRTC `RTCPeerConnection` with every individual viewer.
- Experimental SFU mode (`SCREEGO_SFU_MODE=true`): The server uses `pion/webrtc` to receive RTP packets from the publisher and forward them to viewers.
- SDP negotiation: The presenter creates an offer with video tracks (VP8/VP9/H264), the viewer answers, and both sides exchange ICE candidates.

### 2.3 NAT Traversal: STUN and TURN
- Built-in TURN server: Embeds `pion/turn` listening on UDP/TCP port 3478.
- Relay port range: Allocates a large UDP port range (typically 50000:50200) for media relay fallback when direct UDP connection between peers fails.
- External IP requirement: Requires setting `SCREEGO_EXTERNAL_IP` so the server can advertise reachable endpoints to WebRTC clients.

### 2.4 Rooms and Configuration
- Rooms require names, optional passwords, or token authentication (`SCREEGO_AUTH_MODE`).
- Rooms can be joined with query parameters (e.g., `?room=xyz&create=true`), which often leads to race conditions between WebSocket readiness and room creation state.
- Configuration relies on many environment variables or a `.config` file (`SCREEGO_EXTERNAL_IP`, `SCREEGO_TURN_ADDRESS`, `SCREEGO_TURN_PORT_RANGE`, `SCREEGO_SECRET`, etc.).

---

## 3. Screego Weaknesses for the Offline LAN Classroom Use Case

### 3.1 Confusing and Fragile Room URLs
- Screego uses URLs with complex query strings, hashes, or redirect flows.
- When an audience member scans a code or opens an empty room, they often see a generic grey or blank screen with no clear "Waiting for presenter" status.
- Typing errors lead to uninformative error states rather than helpful guidance.

### 3.2 Over-Engineered NAT Traversal for Pure LAN
- On a single Wi-Fi access point or local subnet, STUN and TURN servers are completely unnecessary. Direct host candidates (local IP:port) work natively.
- Screego's insistence on TURN configuration (`SCREEGO_EXTERNAL_IP`, exposing hundreds of UDP ports) triggers host OS firewall alerts, creates Docker networking headaches, and fails if external IP resolution fails offline.

### 3.3 Utilitarian, Plain UI
- Screego's UI is utilitarian dark-grey with low visual hierarchy and tiny controls.
- Presenters standing at a podium need large, instant visual feedback: a massive scannable QR code visible from meters away, a giant viewer counter showing how many students are connected, and a prominent one-tap "Start Sharing" / "Stop" button.
- Mobile viewers need a clean, responsive interface that immediately focuses on the stream without unnecessary sidebars or clutter.

### 3.4 Host vs. Viewer Secure Context Trap (getDisplayMedia)
- Modern browsers (Chrome, Safari, Firefox, Edge) enforce strict security: `navigator.mediaDevices.getDisplayMedia()` is ONLY permitted in a Secure Context (`http://localhost` or `https://`).
- If a presenter opens the LAN IP directly on their laptop (e.g., `http://192.168.1.50:8080`), browser screen capture fails immediately with a security error.
- Screego does not guide the presenter through this. Beamcast must separate or bridge this seamlessly: host connects via `localhost:8080` (or auto-generated TLS), while viewers connect over LAN `http://192.168.1.50:8080`.

### 3.5 P2P Scaling Limits with 50+ Viewers
- In pure P2P, a presenter streaming 1080p at 2 Mbps to 50 students requires 100 Mbps uplink from a single laptop Wi-Fi card and 50 separate video encoders. This immediately crashes or stalls the presentation.
- An SFU (Selective Forwarding Unit) architecture is mandatory for 50+ viewers: 1 upload stream to the Go server on the laptop, which fans out RTP packets to the 50 viewers.

---

## 4. Key Improvements in Beamcast

| Feature | Screego | Beamcast |
| :--- | :--- | :--- |
| **Setup & Run** | Multiple flags, external IP, port ranges | Zero flags. Run `./beamcast`, auto-detects LAN IP, prints terminal QR |
| **Room Links** | `/index.html?room=xyz`, query strings | Clean, readable routes: `/r/room-name` |
| **Unknown Room** | Blank or confusing screen | Friendly discovery / waiting page with room status |
| **Design Style** | Muted dark grey utilitarian | Neo-brutalism light theme: paper milk background (`#FAF7F2`), crisp bold borders, vibrant accent |
| **Host Experience** | Standard web controls | Presentation dashboard: massive QR code, live student counter, 1-click share |
| **Viewer Experience** | Manual join clicks, unmuted audio quirks | Instant zero-click stream, auto-reconnect on Wi-Fi drop, mobile-first fullscreen |
| **Offline LAN Mode** | Often expects internet or TURN config | 100% offline-first. Works with zero internet on a router or phone hotspot |
| **Packaging** | Go binary with assets or Docker | Single self-contained static binary with embedded React/TS frontend |
