import { useEffect, useRef, useState, useCallback } from 'react'
import { SignalingMessage } from '../types'

interface UseSignalingOptions {
  room: string
  role: 'host' | 'viewer'
  onMessage?: (msg: SignalingMessage) => void
}

export function useSignaling({ room, role, onMessage }: UseSignalingOptions) {
  const wsRef = useRef<WebSocket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [reconnectAttempt, setReconnectAttempt] = useState(0)
  const onMessageRef = useRef(onMessage)
  onMessageRef.current = onMessage

  const connect = useCallback(() => {
    if (wsRef.current && (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING)) {
      return
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const wsUrl = `${protocol}//${host}/ws`

    const ws = new WebSocket(wsUrl)
    wsRef.current = ws

    ws.onopen = () => {
      setIsConnected(true)
      setReconnectAttempt(0)
      // Send join event
      const joinMsg: SignalingMessage = {
        type: 'join',
        room,
        role,
      }
      ws.send(JSON.stringify(joinMsg))
    }

    ws.onmessage = (event) => {
      try {
        const msg: SignalingMessage = JSON.parse(event.data)
        if (onMessageRef.current) {
          onMessageRef.current(msg)
        }
      } catch (err) {
        console.error('[Signaling] Failed to parse message:', err)
      }
    }

    ws.onclose = () => {
      setIsConnected(false)
      wsRef.current = null
      // Attempt reconnection with exponential backoff (max 5s)
      const delay = Math.min(1000 * Math.pow(1.5, reconnectAttempt), 5000)
      setTimeout(() => {
        setReconnectAttempt((prev) => prev + 1)
      }, delay)
    }

    ws.onerror = (err) => {
      console.error('[Signaling] WebSocket error:', err)
      ws.close()
    }
  }, [room, role, reconnectAttempt])

  useEffect(() => {
    connect()
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
        wsRef.current = null
      }
    }
  }, [connect])

  const sendMessage = useCallback((msg: SignalingMessage) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg))
    } else {
      console.warn('[Signaling] Cannot send message, WebSocket not open')
    }
  }, [])

  return {
    isConnected,
    sendMessage,
    reconnectAttempt,
  }
}
