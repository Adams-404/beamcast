package server

import (
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/Adams-404/beamcast/internal/network"
	"github.com/Adams-404/beamcast/internal/signaling"
)

func TestAPIInfoEndpoint(t *testing.T) {
	lanInfo := &network.InterfaceInfo{
		Name:   "wlan0",
		IP:     net.ParseIP("192.168.1.50"),
		IsWiFi: true,
	}

	cfg := Config{
		Host:        "0.0.0.0",
		Port:        8080,
		LANInfo:     lanInfo,
		DefaultRoom: "presentation",
	}

	hub := signaling.NewHub()
	srv := NewServer(cfg, hub)

	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	resp, err := http.Get(ts.URL + "/api/info")
	if err != nil {
		t.Fatalf("Failed to GET /api/info: %v", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("Expected 200 OK, got %d", resp.StatusCode)
	}

	var info InfoResponse
	if err := json.NewDecoder(resp.Body).Decode(&info); err != nil {
		t.Fatalf("Failed to decode info JSON: %v", err)
	}

	if info.LANIP != "192.168.1.50" {
		t.Errorf("Expected LANIP 192.168.1.50, got %s", info.LANIP)
	}
	if info.DefaultRoom != "presentation" {
		t.Errorf("Expected DefaultRoom presentation, got %s", info.DefaultRoom)
	}
}
