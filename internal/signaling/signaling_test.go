package signaling

import (
	"testing"
)

func TestRoomLifecycle(t *testing.T) {
	hub := NewHub()
	room := hub.GetOrCreateRoom("workshop-101")

	if room.Name != "workshop-101" {
		t.Fatalf("Expected room name workshop-101, got %s", room.Name)
	}

	hostClient := &Client{ID: "host-1", RoomName: "workshop-101", Role: "host", Send: make(chan []byte, 10)}
	room.SetHost(hostClient)

	state := room.GetState()
	if !state.HasHost || state.HostClientID != "host-1" {
		t.Fatalf("Expected room state to have host host-1, got %+v", state)
	}

	viewer1 := &Client{ID: "viewer-1", RoomName: "workshop-101", Role: "viewer", Send: make(chan []byte, 10)}
	viewer2 := &Client{ID: "viewer-2", RoomName: "workshop-101", Role: "viewer", Send: make(chan []byte, 10)}

	count := room.AddViewer(viewer1)
	if count != 1 {
		t.Fatalf("Expected 1 viewer, got %d", count)
	}
	count = room.AddViewer(viewer2)
	if count != 2 {
		t.Fatalf("Expected 2 viewers, got %d", count)
	}

	// Test stream status
	room.SetStreaming(true)
	if !room.GetState().IsStreaming {
		t.Fatal("Expected room to be streaming")
	}

	// Remove viewer
	remCount, removed := room.RemoveViewer("viewer-1")
	if !removed || remCount != 1 {
		t.Fatalf("Expected viewer-1 removed and 1 viewer left, got %v and %d", removed, remCount)
	}

	// Remove host
	if !room.RemoveHost(hostClient) {
		t.Fatal("Expected host to be removed")
	}
	if room.GetState().HasHost {
		t.Fatal("Expected room to have no host")
	}
}

func TestHubMessageHandling(t *testing.T) {
	hub := NewHub()
	roomName := "algebra-class"

	hostConn := &Client{ID: "host-xyz", Send: make(chan []byte, 10), Hub: hub}
	viewerConn := &Client{ID: "viewer-abc", Send: make(chan []byte, 10), Hub: hub}

	hub.HandleMessage(hostConn, Message{Type: TypeJoin, Room: roomName, Role: "host"})
	hub.HandleMessage(viewerConn, Message{Type: TypeJoin, Room: roomName, Role: "viewer"})

	room, exists := hub.GetRoom(roomName)
	if !exists {
		t.Fatalf("Room %s should exist in hub", roomName)
	}
	if room.GetViewerCount() != 1 {
		t.Fatalf("Expected 1 viewer, got %d", room.GetViewerCount())
	}

	// Stream start message
	hub.HandleMessage(hostConn, Message{Type: TypeStreamStarted})
	if !room.IsStreaming {
		t.Fatal("Room should be streaming after TypeStreamStarted")
	}
}
