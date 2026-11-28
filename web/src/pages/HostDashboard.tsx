import React, { useState, useEffect, useRef } from 'react'
import { Play, Square, Settings, RefreshCw, AlertCircle, Monitor } from 'lucide-react'
import { Header } from '../components/Header'
import { BigQRCode } from '../components/BigQRCode'
import { ViewerCountBadge } from '../components/ViewerCountBadge'
import { SecureContextBanner } from '../components/SecureContextBanner'
import { useSignaling } from '../hooks/useSignaling'
import { useHostWebRTC, QUALITY_PRESETS } from '../hooks/useWebRTC'
import { ServerInfo, SignalingMessage } from '../types'

const ADJECTIVES = ['swift', 'bright', 'bold', 'clever', 'solar', 'vivid', 'rapid', 'atomic']
const NOUNS = ['fox', 'beacon', 'orbit', 'pulse', 'stream', 'spark', 'hawk', 'laser']

function generateRandomRoomName(): string {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)]
  const num = Math.floor(Math.random() * 90) + 10
  return `${adj}-${noun}-${num}`
}

interface HostDashboardProps {
  initialRoom?: string
}

export const HostDashboard: React.FC<HostDashboardProps> = ({ initialRoom }) => {
  const [roomName, setRoomName] = useState(initialRoom || generateRandomRoomName())
  const [viewerCount, setViewerCount] = useState(0)
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null)
  const videoPreviewRef = useRef<HTMLVideoElement>(null)

  // Fetch server info for LAN IP & port
  useEffect(() => {
    fetch('/api/info')
      .then((res) => res.json())
      .then((data: ServerInfo) => {
        setServerInfo(data)
        if (!initialRoom && data.defaultRoom) {
          setRoomName(data.defaultRoom)
        }
      })
      .catch((err) => console.error('[Host] Failed to fetch server info:', err))
  }, [initialRoom])

  const handleSignalingMessage = (msg: SignalingMessage) => {
    switch (msg.type) {
      case 'room_state':
        if (typeof msg.viewerCount === 'number') {
          setViewerCount(msg.viewerCount)
        }
        break
      case 'viewer_joined':
      case 'viewer_left':
        if (typeof msg.viewerCount === 'number') {
          setViewerCount(msg.viewerCount)
        }
        break
    }
    // Also pass to WebRTC host handler
    handleHostSignaling(msg)
  }

  const { isConnected, sendMessage } = useSignaling({
    room: roomName,
    role: 'host',
    onMessage: handleSignalingMessage,
  })

  const {
    localStream,
    isStreaming,
    streamError,
    selectedPreset,
    setSelectedPreset,
    startSharing,
    stopSharing,
    handleHostSignaling,
  } = useHostWebRTC({
    sendMessage,
    onStreamStateChange: () => {},
  })

  // Attach local stream to preview element
  useEffect(() => {
    if (videoPreviewRef.current && localStream) {
      videoPreviewRef.current.srcObject = localStream
    }
  }, [localStream])

  // Construct audience viewer URL
  const audienceHost = serverInfo ? `${serverInfo.lanIp}:${serverInfo.port}` : window.location.host
  const audienceProtocol = serverInfo?.useHttps ? 'https:' : 'http:'
  const viewerUrl = `${audienceProtocol}//${audienceHost}/r/${roomName}`

  return (
    <div className="min-h-screen bg-paper-milk flex flex-col font-sans">
      <Header
        lanIp={serverInfo?.lanIp}
        port={serverInfo?.port}
        isConnected={isConnected}
        roomName={roomName}
      />

      <SecureContextBanner />

      <main className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-8 space-y-6">
        {/* Top Control Bar */}
        <div className="bg-paper-card border-3 border-black p-4 md:p-6 shadow-brutal flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Room Name Selector */}
          <div className="flex-1 max-w-md">
            <label className="block text-xs uppercase font-black text-gray-700 mb-1">
              Presentation Room Name
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                disabled={isStreaming}
                value={roomName}
                onChange={(e) => setRoomName(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''))}
                className="w-full bg-paper-milk px-3 py-2 border-2 border-black font-mono font-bold text-base focus:outline-none focus:bg-white disabled:opacity-60"
              />
              {!isStreaming && (
                <button
                  onClick={() => setRoomName(generateRandomRoomName())}
                  title="Generate Random Room Name"
                  className="p-2.5 bg-paper-milk border-2 border-black btn-brutal shadow-brutal-sm hover:bg-primary hover:text-white"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Quality Preset */}
          <div className="flex flex-col justify-end">
            <label className="block text-xs uppercase font-black text-gray-700 mb-1 flex items-center space-x-1">
              <Settings className="w-3.5 h-3.5" />
              <span>Quality Preset</span>
            </label>
            <select
              disabled={isStreaming}
              value={selectedPreset.name}
              onChange={(e) => {
                const found = QUALITY_PRESETS.find((p) => p.name === e.target.value)
                if (found) setSelectedPreset(found)
              }}
              className="bg-paper-milk px-3 py-2 border-2 border-black font-bold text-sm focus:outline-none focus:bg-white disabled:opacity-60 cursor-pointer"
            >
              {QUALITY_PRESETS.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Big Action Button */}
          <div className="flex items-end">
            {!isStreaming ? (
              <button
                onClick={startSharing}
                className="w-full md:w-auto px-8 py-3.5 bg-accent hover:bg-accent-hover text-white border-3 border-black font-black text-base md:text-lg uppercase tracking-wider flex items-center justify-center space-x-2 btn-brutal shadow-brutal"
              >
                <Play className="w-6 h-6 fill-current" />
                <span>Start Sharing</span>
              </button>
            ) : (
              <button
                onClick={stopSharing}
                className="w-full md:w-auto px-8 py-3.5 bg-danger text-white border-3 border-black font-black text-base md:text-lg uppercase tracking-wider flex items-center justify-center space-x-2 btn-brutal shadow-brutal"
              >
                <Square className="w-5 h-5 fill-current" />
                <span>Stop Sharing</span>
              </button>
            )}
          </div>
        </div>

        {/* Error Notification */}
        {streamError && (
          <div className="bg-danger-light border-3 border-danger p-4 shadow-brutal flex items-center space-x-3 text-danger font-bold text-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{streamError}</span>
          </div>
        )}

        {/* Main Grid: QR & Stats vs Stream Preview */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left Column: Live Stats and QR Code */}
          <div className="md:col-span-5 space-y-6">
            <ViewerCountBadge count={viewerCount} isStreaming={isStreaming} />
            <BigQRCode url={viewerUrl} roomName={roomName} />
          </div>

          {/* Right Column: Live Stream Preview or Getting Started */}
          <div className="md:col-span-7">
            {isStreaming && localStream ? (
              <div className="bg-paper-card border-3 border-black p-4 md:p-6 shadow-brutal space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wide">
                    <span className="w-3 h-3 rounded-full bg-success animate-ping" />
                    <span>Broadcasting Live</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-gray-600">
                    {selectedPreset.label}
                  </span>
                </div>

                <div className="relative aspect-video bg-black border-2 border-black overflow-hidden shadow-inner flex items-center justify-center">
                  <video
                    ref={videoPreviewRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-contain"
                  />
                </div>
              </div>
            ) : (
              <div className="bg-paper-card border-3 border-black p-6 md:p-8 shadow-brutal space-y-4">
                <div className="flex items-center space-x-3 mb-2">
                  <div className="bg-primary text-white p-2.5 border-2 border-black shadow-brutal-sm">
                    <Monitor className="w-6 h-6" />
                  </div>
                  <h3 className="text-xl font-black uppercase tracking-tight">
                    Ready to Present
                  </h3>
                </div>

                <div className="space-y-3 text-sm font-medium leading-relaxed">
                  <p className="font-bold">
                    Follow these 3 simple steps to present over local Wi-Fi:
                  </p>
                  <ol className="list-decimal list-inside space-y-2 font-mono text-xs md:text-sm pl-2">
                    <li>
                      Confirm your students are connected to the same Wi-Fi router or mobile hotspot.
                    </li>
                    <li>
                      Click the big <span className="font-bold text-accent">Start Sharing</span> button above and select your slides or screen.
                    </li>
                    <li>
                      Show the <span className="font-bold text-primary">QR Code</span> on your screen so students can scan and watch instantly on their phones or laptops.
                    </li>
                  </ol>
                </div>

                <div className="p-3 bg-paper-milk border-2 border-black text-xs font-mono font-bold text-gray-800">
                  Tip: No internet is needed. Students do not need to install apps, login, or click anything.
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
