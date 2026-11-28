package signaling

import (
	"encoding/json"
	"sync"
)

// Room represents an active presentation room in memory.
type Room struct {
	Name        string
	Host        *Client
	Viewers     map[string]*Client
	IsStreaming bool
	mu          sync.RWMutex
}

// NewRoom creates a new Room instance.
func NewRoom(name string) *Room {
	return &Room{
		Name:    name,
		Viewers: make(map[string]*Client),
	}
}

// SetHost registers or updates the host for this room.
func (r *Room) SetHost(client *Client) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.Host = client
}

// RemoveHost clears the host if it matches the given client.
func (r *Room) RemoveHost(client *Client) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.Host != nil && r.Host.ID == client.ID {
		r.Host = nil
		r.IsStreaming = false
		return true
	}
	return false
}

// AddViewer adds a viewer client to the room.
func (r *Room) AddViewer(client *Client) int {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.Viewers[client.ID] = client
	return len(r.Viewers)
}

// RemoveViewer removes a viewer client from the room.
func (r *Room) RemoveViewer(clientID string) (int, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, exists := r.Viewers[clientID]; exists {
		delete(r.Viewers, clientID)
		return len(r.Viewers), true
	}
	return len(r.Viewers), false
}

// GetViewerCount returns the current number of connected viewers.
func (r *Room) GetViewerCount() int {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return len(r.Viewers)
}

// SetStreaming updates the streaming status.
func (r *Room) SetStreaming(isStreaming bool) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.IsStreaming = isStreaming
}

// GetState returns a snapshot of the room's current state.
func (r *Room) GetState() RoomStatePayload {
	r.mu.RLock()
	defer r.mu.RUnlock()
	var hostID string
	if r.Host != nil {
		hostID = r.Host.ID
	}
	return RoomStatePayload{
		RoomName:     r.Name,
		HasHost:      r.Host != nil,
		IsStreaming:  r.IsStreaming,
		ViewerCount:  len(r.Viewers),
		HostClientID: hostID,
	}
}

// BroadcastViewers sends a message to all connected viewers in the room.
func (r *Room) BroadcastViewers(msg Message) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	for _, viewer := range r.Viewers {
		viewer.SendJSON(msg)
	}
}

// BroadcastAll sends a message to both the host and all viewers.
func (r *Room) BroadcastAll(msg Message) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	if r.Host != nil {
		r.Host.SendJSON(msg)
	}
	for _, viewer := range r.Viewers {
		viewer.SendJSON(msg)
	}
}

// GetViewer retrieves a viewer by ID.
func (r *Room) GetViewer(id string) (*Client, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	v, ok := r.Viewers[id]
	return v, ok
}

// IsEmpty returns true if the room has no host and no viewers.
func (r *Room) IsEmpty() bool {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return r.Host == nil && len(r.Viewers) == 0
}

func marshalPayload(v any) json.RawMessage {
	b, _ := json.Marshal(v)
	return b
}
