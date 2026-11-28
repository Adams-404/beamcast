package network

import (
	"bytes"
	"strings"
	"testing"
)

func TestFindPrimaryLANIP(t *testing.T) {
	info, err := FindPrimaryLANIP("")
	if err != nil {
		t.Fatalf("FindPrimaryLANIP returned error: %v", err)
	}
	if info == nil {
		t.Fatal("Expected non-nil InterfaceInfo")
	}
	if info.IP == nil {
		t.Fatal("Expected valid IP address")
	}
	t.Logf("Detected primary interface: %s with IP: %s (isWiFi: %v)", info.Name, info.IP.String(), info.IsWiFi)
}

func TestPrintTerminalQRTo(t *testing.T) {
	var buf bytes.Buffer
	testURL := "http://192.168.1.100:8080/r/demo"
	PrintTerminalQRTo(&buf, testURL)

	output := buf.String()
	if len(output) == 0 {
		t.Fatal("Expected non-empty ASCII QR code output")
	}
	if !strings.Contains(output, "█") && !strings.Contains(output, " ") {
		t.Errorf("Unexpected QR output format: %s", output)
	}
}

func TestCheckPortAvailable(t *testing.T) {
	// Port 0 picks a free dynamic port
	err := CheckPortAvailable("127.0.0.1", 0)
	if err != nil {
		t.Errorf("Expected port 0 to be available, got: %v", err)
	}
}
