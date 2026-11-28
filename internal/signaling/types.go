package signaling

import "encoding/json"

// MessageType defines the signaling event types.
type MessageType string

const (
	TypeJoin          MessageType = "join"
	TypeRoomState     MessageType = "room_state"
	TypeViewerJoined  MessageType = "viewer_joined"
	TypeViewerLeft    MessageType = "viewer_left"
	TypeOffer         MessageType = "offer"
	TypeAnswer        MessageType = "answer"
	TypeCandidate     MessageType = "candidate"
	TypeStreamStarted MessageType = "stream_started"
	TypeStreamStopped MessageType = "stream_stopped"
	TypePing          MessageType = "ping"
	TypePong          MessageType = "pong"
	TypeError         MessageType = "error"
)

// Message is the standard JSON envelope exchanged over WebSocket.
type Message struct {
	Type        MessageType     `json:"type"`
	Room        string          `json:"room,omitempty"`
	Role        string          `json:"role,omitempty"` // "host" or "viewer"
	ClientID    string          `json:"clientId,omitempty"`
	TargetID    string          `json:"targetId,omitempty"`
	Payload     json.RawMessage `json:"payload,omitempty"`
	ViewerCount int             `json:"viewerCount,omitempty"`
	IsStreaming bool            `json:"isStreaming,omitempty"`
	Message     string          `json:"message,omitempty"`
}

// RoomStatePayload describes the current state of a room sent to clients upon joining.
type RoomStatePayload struct {
	RoomName     string `json:"roomName"`
	HasHost      bool   `json:"hasHost"`
	IsStreaming  bool   `json:"isStreaming"`
	ViewerCount  int    `json:"viewerCount"`
	HostClientID string `json:"hostClientId,omitempty"`
}
