package signaling

import (
	"crypto/rand"
	"encoding/hex"
	"log"
	"net/http"
	"sync"

	"github.com/gorilla/websocket"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		// Allow all origins for LAN / offline access
		return true
	},
}

// Hub manages active rooms and coordinates message routing.
type Hub struct {
	rooms map[string]*Room
	mu    sync.RWMutex
}

// NewHub initializes a Hub.
func NewHub() *Hub {
	return &Hub{
		rooms: make(map[string]*Room),
	}
}

// GetOrCreateRoom gets or creates a room by name.
func (h *Hub) GetOrCreateRoom(name string) *Room {
	h.mu.Lock()
	defer h.mu.Unlock()
	if r, exists := h.rooms[name]; exists {
		return r
	}
	r := NewRoom(name)
	h.rooms[name] = r
	return r
}

// GetRoom retrieves a room if it exists.
func (h *Hub) GetRoom(name string) (*Room, bool) {
	h.mu.RLock()
	defer h.mu.RUnlock()
	r, exists := h.rooms[name]
	return r, exists
}

// RegisterClient associates a client with a room based on the join message.
func (h *Hub) RegisterClient(c *Client, roomName, role string) {
	c.RoomName = roomName
	c.Role = role

	room := h.GetOrCreateRoom(roomName)

	if role == "host" {
		room.SetHost(c)
		log.Printf("[Signaling] Host %s joined room: %s", c.ID, roomName)
	} else {
		count := room.AddViewer(c)
		log.Printf("[Signaling] Viewer %s joined room: %s (total viewers: %d)", c.ID, roomName, count)

		// Notify host that a new viewer joined
		if room.Host != nil {
			room.Host.SendJSON(Message{
				Type:        TypeViewerJoined,
				Room:        roomName,
				ClientID:    c.ID,
				ViewerCount: count,
			})
		}
	}

	// Send current room state to the newly joined client
	state := room.GetState()
	c.SendJSON(Message{
		Type:        TypeRoomState,
		Room:        roomName,
		ClientID:    c.ID,
		ViewerCount: state.ViewerCount,
		IsStreaming: state.IsStreaming,
		Payload:     marshalPayload(state),
	})
}

// UnregisterClient removes a client when disconnected.
func (h *Hub) UnregisterClient(c *Client) {
	if c.RoomName == "" {
		return
	}

	h.mu.Lock()
	room, exists := h.rooms[c.RoomName]
	h.mu.Unlock()

	if !exists {
		return
	}

	if c.Role == "host" {
		if room.RemoveHost(c) {
			log.Printf("[Signaling] Host %s left room: %s", c.ID, c.RoomName)
			// Inform viewers that host has left and stream has stopped
			room.BroadcastViewers(Message{
				Type:        TypeStreamStopped,
				Room:        c.RoomName,
				Message:     "Presenter has disconnected",
				IsStreaming: false,
			})
		}
	} else {
		newCount, removed := room.RemoveViewer(c.ID)
		if removed {
			log.Printf("[Signaling] Viewer %s left room: %s (remaining: %d)", c.ID, c.RoomName, newCount)
			if room.Host != nil {
				room.Host.SendJSON(Message{
					Type:        TypeViewerLeft,
					Room:        c.RoomName,
					ClientID:    c.ID,
					ViewerCount: newCount,
				})
			}
		}
	}

	// Clean up empty room
	h.mu.Lock()
	if room.IsEmpty() {
		delete(h.rooms, c.RoomName)
		log.Printf("[Signaling] Cleaned up empty room: %s", c.RoomName)
	}
	h.mu.Unlock()
}

// HandleMessage routes messages between clients in a room.
func (h *Hub) HandleMessage(c *Client, msg Message) {
	switch msg.Type {
	case TypeJoin:
		role := msg.Role
		if role != "host" {
			role = "viewer"
		}
		roomName := msg.Room
		if roomName == "" {
			roomName = "presentation"
		}
		h.RegisterClient(c, roomName, role)

	case TypeStreamStarted:
		if c.Role == "host" {
			if room, exists := h.GetRoom(c.RoomName); exists {
				room.SetStreaming(true)
				log.Printf("[Signaling] Stream started in room: %s", c.RoomName)
				room.BroadcastViewers(Message{
					Type:        TypeStreamStarted,
					Room:        c.RoomName,
					IsStreaming: true,
				})
			}
		}

	case TypeStreamStopped:
		if c.Role == "host" {
			if room, exists := h.GetRoom(c.RoomName); exists {
				room.SetStreaming(false)
				log.Printf("[Signaling] Stream stopped in room: %s", c.RoomName)
				room.BroadcastViewers(Message{
					Type:        TypeStreamStopped,
					Room:        c.RoomName,
					IsStreaming: false,
				})
			}
		}

	case TypeOffer:
		// Host sends offer to specific viewer (or in SFU to server)
		if room, exists := h.GetRoom(c.RoomName); exists {
			if msg.TargetID != "" {
				if viewer, ok := room.GetViewer(msg.TargetID); ok {
					viewer.SendJSON(msg)
				}
			}
		}

	case TypeAnswer:
		// Viewer sends answer back to host
		if room, exists := h.GetRoom(c.RoomName); exists {
			if room.Host != nil {
				room.Host.SendJSON(msg)
			}
		}

	case TypeCandidate:
		// Relay ICE candidate to the opposite party
		if room, exists := h.GetRoom(c.RoomName); exists {
			if c.Role == "host" {
				if msg.TargetID != "" {
					if viewer, ok := room.GetViewer(msg.TargetID); ok {
						viewer.SendJSON(msg)
					}
				}
			} else {
				// Viewer sends ICE candidate to host
				if room.Host != nil {
					room.Host.SendJSON(msg)
				}
			}
		}

	case TypePing:
		c.SendJSON(Message{Type: TypePong})

	default:
		log.Printf("[Signaling] Unrecognized message type: %s from %s", msg.Type, c.ID)
	}
}

// ServeWS upgrades the HTTP request to WebSocket and runs the client pumps.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("[Signaling] WebSocket upgrade failed: %v", err)
		return
	}

	clientID := generateID(8)
	client := NewClient(clientID, "", "", h, conn)

	go client.WritePump()
	go client.ReadPump()
}

func generateID(length int) string {
	b := make([]byte, length)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
