import { useRef, useState, useCallback, useEffect } from 'react'
import { SignalingMessage } from '../types'

interface QualityPreset {
  name: string
  label: string
  width: number
  height: number
  frameRate: number
}

export const QUALITY_PRESETS: QualityPreset[] = [
  { name: '1080p-15', label: '1080p @ 15fps (Slides & Code)', width: 1920, height: 1080, frameRate: 15 },
  { name: '720p-30', label: '720p @ 30fps (Fluid Motion)', width: 1280, height: 720, frameRate: 30 },
  { name: '1080p-30', label: '1080p @ 30fps (High Performance)', width: 1920, height: 1080, frameRate: 30 },
]

interface UseHostWebRTCOptions {
  sendMessage: (msg: SignalingMessage) => void
  onStreamStateChange?: (isStreaming: boolean) => void
}

export function useHostWebRTC({ sendMessage, onStreamStateChange }: UseHostWebRTCOptions) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<QualityPreset>(QUALITY_PRESETS[0])
  const [streamError, setStreamError] = useState<string | null>(null)

  // Map of viewerClientId -> RTCPeerConnection
  const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map())
  const streamRef = useRef<MediaStream | null>(null)
  streamRef.current = localStream

  const startSharing = useCallback(async () => {
    setStreamError(null)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      const err = 'Screen capture is not supported or blocked by insecure context. Please open http://localhost:8080'
      setStreamError(err)
      return null
    }

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: selectedPreset.width },
          height: { ideal: selectedPreset.height },
          frameRate: { max: selectedPreset.frameRate },
        },
        audio: true,
      })

      // Handle user stopping stream from browser UI
      stream.getVideoTracks()[0].onended = () => {
        stopSharing()
      }

      setLocalStream(stream)
      setIsStreaming(true)
      if (onStreamStateChange) onStreamStateChange(true)
      sendMessage({ type: 'stream_started' })

      return stream
    } catch (err: any) {
      console.error('[WebRTC] getDisplayMedia error:', err)
      if (err.name === 'NotAllowedError') {
        setStreamError('Screen capture permission was denied.')
      } else {
        setStreamError(err.message || 'Failed to start screen capture.')
      }
      return null
    }
  }, [selectedPreset, sendMessage, onStreamStateChange])

  const stopSharing = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
    }
    setLocalStream(null)
    setIsStreaming(false)
    if (onStreamStateChange) onStreamStateChange(false)
    sendMessage({ type: 'stream_stopped' })

    // Close all viewer peer connections
    peerConnections.current.forEach((pc) => pc.close())
    peerConnections.current.clear()
  }, [sendMessage, onStreamStateChange])

  // Handle incoming signaling messages directed to the host
  const handleHostSignaling = useCallback(async (msg: SignalingMessage) => {
    switch (msg.type) {
      case 'viewer_joined': {
        const viewerId = msg.clientId
        if (!viewerId || !streamRef.current) return

        console.log(`[WebRTC] Viewer ${viewerId} joined, creating peer connection`)
        // Create peer connection for this viewer
        // Offline LAN: empty iceServers ensures instant direct host candidate binding
        const pc = new RTCPeerConnection({ iceServers: [] })
        peerConnections.current.set(viewerId, pc)

        // Add local tracks to peer connection
        streamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, streamRef.current!)
        })

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendMessage({
              type: 'candidate',
              targetId: viewerId,
              payload: event.candidate,
            })
          }
        }

        pc.onconnectionstatechange = () => {
          if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
            pc.close()
            peerConnections.current.delete(viewerId)
          }
        }

        // Create and send SDP offer
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        sendMessage({
          type: 'offer',
          targetId: viewerId,
          payload: offer,
        })
        break
      }

      case 'answer': {
        const viewerId = msg.clientId
        if (!viewerId) return
        const pc = peerConnections.current.get(viewerId)
        if (pc && msg.payload) {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
        }
        break
      }

      case 'candidate': {
        const viewerId = msg.clientId
        if (!viewerId) return
        const pc = peerConnections.current.get(viewerId)
        if (pc && msg.payload) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(msg.payload))
          } catch (err) {
            console.error('[WebRTC] Failed to add ICE candidate:', err)
          }
        }
        break
      }

      case 'viewer_left': {
        const viewerId = msg.clientId
        if (!viewerId) return
        const pc = peerConnections.current.get(viewerId)
        if (pc) {
          pc.close()
          peerConnections.current.delete(viewerId)
        }
        break
      }
    }
  }, [sendMessage])

  useEffect(() => {
    return () => {
      stopSharing()
    }
  }, [stopSharing])

  return {
    localStream,
    isStreaming,
    streamError,
    selectedPreset,
    setSelectedPreset,
    startSharing,
    stopSharing,
    handleHostSignaling,
  }
}

interface UseViewerWebRTCOptions {
  sendMessage: (msg: SignalingMessage) => void
}

export function useViewerWebRTC({ sendMessage }: UseViewerWebRTCOptions) {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>('new')
  const pcRef = useRef<RTCPeerConnection | null>(null)

  const handleViewerSignaling = useCallback(async (msg: SignalingMessage) => {
    switch (msg.type) {
      case 'offer': {
        if (!msg.payload) return

        console.log('[WebRTC] Received offer from host')
        // Clean up any existing connection
        if (pcRef.current) {
          pcRef.current.close()
        }

        const pc = new RTCPeerConnection({ iceServers: [] })
        pcRef.current = pc

        pc.ontrack = (event) => {
          console.log('[WebRTC] Received remote track:', event.track.kind)
          if (event.streams && event.streams[0]) {
            setRemoteStream(event.streams[0])
          } else {
            const stream = new MediaStream([event.track])
            setRemoteStream(stream)
          }
        }

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            sendMessage({
              type: 'candidate',
              payload: event.candidate,
            })
          }
        }

        pc.onconnectionstatechange = () => {
          console.log('[WebRTC] Connection state changed:', pc.connectionState)
          setConnectionState(pc.connectionState)
        }

        await pc.setRemoteDescription(new RTCSessionDescription(msg.payload))
        const answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)

        sendMessage({
          type: 'answer',
          payload: answer,
        })
        break
      }

      case 'candidate': {
        if (pcRef.current && msg.payload) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(msg.payload))
          } catch (err) {
            console.error('[WebRTC] Error adding ICE candidate:', err)
          }
        }
        break
      }

      case 'stream_stopped': {
        setRemoteStream(null)
        if (pcRef.current) {
          pcRef.current.close()
          pcRef.current = null
        }
        setConnectionState('closed')
        break
      }
    }
  }, [sendMessage])

  useEffect(() => {
    return () => {
      if (pcRef.current) {
        pcRef.current.close()
        pcRef.current = null
      }
    }
  }, [])

  return {
    remoteStream,
    connectionState,
    handleViewerSignaling,
  }
}
