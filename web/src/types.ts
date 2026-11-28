export type MessageType =
  | 'join'
  | 'room_state'
  | 'viewer_joined'
  | 'viewer_left'
  | 'offer'
  | 'answer'
  | 'candidate'
  | 'stream_started'
  | 'stream_stopped'
  | 'ping'
  | 'pong'
  | 'error'

export interface SignalingMessage {
  type: MessageType
  room?: string
  role?: 'host' | 'viewer'
  clientId?: string
  targetId?: string
  payload?: any
  viewerCount?: number
  isStreaming?: boolean
  message?: string
}

export interface RoomStatePayload {
  roomName: string
  hasHost: boolean
  isStreaming: boolean
  viewerCount: number
  hostClientId?: string
}

export interface ServerInfo {
  version: string
  lanIp: string
  interfaceName: string
  port: number
  defaultRoom: string
  useHttps: boolean
  allInterfaces?: string[]
}
