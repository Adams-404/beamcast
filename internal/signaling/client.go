package signaling

import (
	"encoding/json"
	"log"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	writeWait      = 10 * time.Second
	pongWait       = 60 * time.Second
	pingPeriod     = (pongWait * 9) / 10
	maxMessageSize = 512 * 1024 // 512 KB to accommodate large SDP offers
)

// Client represents an active WebSocket connection.
type Client struct {
	ID       string
	RoomName string
	Role     string // "host" or "viewer"
	Hub      *Hub
	Conn     *websocket.Conn
	Send     chan []byte
	mu       sync.Mutex
	isClosed bool
}

// NewClient initializes a new Client instance.
func NewClient(id, roomName, role string, hub *Hub, conn *websocket.Conn) *Client {
	return &Client{
		ID:       id,
		RoomName: roomName,
		Role:     role,
		Hub:      hub,
		Conn:     conn,
		Send:     make(chan []byte, 64),
	}
}

// SendJSON safely marshals and sends a JSON message to the client.
func (c *Client) SendJSON(msg Message) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.isClosed {
		return
	}
	data, err := json.Marshal(msg)
	if err != nil {
		log.Printf("[Signaling] Failed to marshal message: %v", err)
		return
	}
	select {
	case c.Send <- data:
	default:
		log.Printf("[Signaling] Client %s send channel buffer full, dropping message", c.ID)
	}
}

// Close marks the client as closed and shuts down its send channel.
func (c *Client) Close() {
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.isClosed {
		c.isClosed = true
		close(c.Send)
		_ = c.Conn.Close()
	}
}

// ReadPump listens for incoming messages on the WebSocket connection.
func (c *Client) ReadPump() {
	defer func() {
		c.Hub.UnregisterClient(c)
		c.Close()
	}()

	c.Conn.SetReadLimit(maxMessageSize)
	_ = c.Conn.SetReadDeadline(time.Now().Add(pongWait))
	c.Conn.SetPongHandler(func(string) error {
		_ = c.Conn.SetReadDeadline(time.Now().Add(pongWait))
		return nil
	})

	for {
		_, raw, err := c.Conn.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err, websocket.CloseGoingAway, websocket.CloseAbnormalClosure) {
				log.Printf("[Signaling] Client %s read error: %v", c.ID, err)
			}
			break
		}

		var msg Message
		if err := json.Unmarshal(raw, &msg); err != nil {
			log.Printf("[Signaling] Invalid message from %s: %v", c.ID, err)
			continue
		}

		// Ensure client ID is attached
		msg.ClientID = c.ID
		msg.Room = c.RoomName
		c.Hub.HandleMessage(c, msg)
	}
}

// WritePump pushes queued messages to the WebSocket connection.
func (c *Client) WritePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		_ = c.Conn.Close()
	}()

	for {
		select {
		case message, ok := <-c.Send:
			_ = c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if !ok {
				_ = c.Conn.WriteMessage(websocket.CloseMessage, []byte{})
				return
			}

			w, err := c.Conn.NextWriter(websocket.TextMessage)
			if err != nil {
				return
			}
			_, _ = w.Write(message)

			// Drain any additional queued messages into the same frame
			n := len(c.Send)
			for i := 0; i < n; i++ {
				_, _ = w.Write([]byte{'\n'})
				_, _ = w.Write(<-c.Send)
			}

			if err := w.Close(); err != nil {
				return
			}

		case <-ticker.C:
			_ = c.Conn.SetWriteDeadline(time.Now().Add(writeWait))
			if err := c.Conn.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}
		}
	}
}
