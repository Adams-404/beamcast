import React, { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Volume2, VolumeX, Radio, Loader2 } from 'lucide-react'
import { Header } from '../components/Header'
import { useSignaling } from '../hooks/useSignaling'
import { useViewerWebRTC } from '../hooks/useWebRTC'
import { SignalingMessage } from '../types'

interface ViewerPageProps {
  roomName: string
}

export const ViewerPage: React.FC<ViewerPageProps> = ({ roomName }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [hasHost, setHasHost] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [viewerCount, setViewerCount] = useState(1)

  const handleSignalingMessage = (msg: SignalingMessage) => {
    switch (msg.type) {
      case 'room_state':
        if (msg.payload) {
          setHasHost(Boolean(msg.payload.hasHost))
          setIsStreaming(Boolean(msg.payload.isStreaming))
          setViewerCount(msg.payload.viewerCount || 1)
        }
        break
      case 'stream_started':
        setIsStreaming(true)
        break
      case 'stream_stopped':
        setIsStreaming(false)
        break
      case 'viewer_joined':
      case 'viewer_left':
        if (typeof msg.viewerCount === 'number') {
          setViewerCount(msg.viewerCount)
        }
        break
    }
    // Forward to WebRTC viewer handler
    handleViewerSignaling(msg)
  }

  const { isConnected, sendMessage, reconnectAttempt } = useSignaling({
    room: roomName,
    role: 'viewer',
    onMessage: handleSignalingMessage,
  })

  const { remoteStream, handleViewerSignaling } = useViewerWebRTC({
    sendMessage,
  })

  // Attach remote stream to video element when available and auto-play
  useEffect(() => {
    if (videoRef.current && remoteStream) {
      videoRef.current.srcObject = remoteStream
      videoRef.current.play().catch((err) => {
        console.warn('[Viewer] Autoplay without mute failed, ensuring muted:', err)
        if (videoRef.current) {
          videoRef.current.muted = true
          setIsMuted(true)
          videoRef.current.play().catch((e) => console.error('[Viewer] Play failed:', e))
        }
      })
    }
  }, [remoteStream])

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(console.error)
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(console.error)
    }
  }

  // Track fullscreen changes (e.g. user pressing ESC)
  useEffect(() => {
    const handleFSChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', handleFSChange)
    return () => document.removeEventListener('fullscreenchange', handleFSChange)
  }, [])

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted
      setIsMuted(videoRef.current.muted)
    }
  }

  return (
    <div className="min-h-screen bg-paper-milk flex flex-col font-sans">
      <Header isConnected={isConnected} roomName={roomName} />

      <main className="flex-1 flex flex-col items-center justify-center p-2 sm:p-4 md:p-6 w-full max-w-6xl mx-auto">
        {/* Reconnecting Banner */}
        {!isConnected && reconnectAttempt > 0 && (
          <div className="w-full mb-3 bg-accent text-black font-black text-xs uppercase px-4 py-2 border-2 border-black shadow-brutal-sm flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Wi-Fi dropped. Reconnecting (attempt {reconnectAttempt})...</span>
            </div>
            <span className="text-[10px] bg-white px-2 py-0.5 border border-black">Retrying</span>
          </div>
        )}

        {/* Video Player Card */}
        <div
          ref={containerRef}
          className="relative w-full aspect-video bg-black border-3 sm:border-4 border-black shadow-brutal-lg overflow-hidden flex items-center justify-center group"
        >
          {remoteStream && isStreaming ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={isMuted}
                className="w-full h-full object-contain cursor-pointer"
                onClick={toggleFullscreen}
              />

              {/* Player Overlay Controls */}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 sm:p-4 flex items-center justify-between opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                <div className="flex items-center space-x-2 text-white">
                  <span className="w-2.5 h-2.5 rounded-full bg-success animate-ping" />
                  <span className="text-xs font-mono font-bold uppercase tracking-wider">
                    Live Stream
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={toggleMute}
                    className="p-2 bg-white text-black border-2 border-black btn-brutal shadow-brutal-sm font-bold"
                    title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>

                  <button
                    onClick={toggleFullscreen}
                    className="p-2 bg-primary text-white border-2 border-black btn-brutal shadow-brutal-sm font-bold"
                    title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  >
                    {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Waiting for Presenter Screen */
            <div className="text-center p-6 sm:p-10 max-w-md w-full bg-paper-card border-3 border-black shadow-brutal m-4">
              <div className="inline-flex p-4 bg-primary text-white border-2 border-black shadow-brutal-sm mb-4">
                <Radio className="w-8 h-8 sm:w-10 sm:h-10 animate-pulse" />
              </div>

              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight mb-2">
                Waiting for Presenter
              </h2>

              <p className="text-xs sm:text-sm font-bold text-gray-700 font-mono mb-6">
                Room: <span className="text-primary font-black">{roomName}</span>
              </p>

              <div className="p-3 bg-paper-milk border-2 border-black text-xs font-bold space-y-1 mb-4">
                <div className="flex items-center justify-center space-x-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      hasHost ? 'bg-success' : 'bg-accent'
                    }`}
                  />
                  <span>
                    {hasHost
                      ? 'Presenter connected. Starting screen share shortly...'
                      : 'Presenter has not joined this room yet.'}
                  </span>
                </div>
              </div>

              <p className="text-[11px] font-mono text-gray-500">
                Stream starts automatically as soon as presentation begins. No clicks required.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Bar Info */}
        <div className="w-full mt-4 flex items-center justify-between text-xs font-bold text-gray-700 px-2 flex-wrap gap-2">
          <div className="flex items-center space-x-2">
            <span className="uppercase font-mono">Status:</span>
            <span className="font-mono text-black">
              {isStreaming ? 'Receiving video' : 'Standby'}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <span>Room: <strong className="text-black font-mono">{roomName}</strong></span>
            <span>•</span>
            <span>Audience: <strong className="text-black font-mono">{viewerCount}</strong></span>
          </div>
        </div>
      </main>
    </div>
  )
}
