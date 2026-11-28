package network

import (
	"fmt"
	"net"
	"runtime"
)

// CheckPortAvailable checks if the given port can be bound.
func CheckPortAvailable(host string, port int) error {
	addr := fmt.Sprintf("%s:%d", host, port)
	ln, err := net.Listen("tcp", addr)
	if err != nil {
		return err
	}
	_ = ln.Close()
	return nil
}

// PrintFirewallAdvice prints actionable tips if students report connection issues.
func PrintFirewallAdvice(port int) {
	fmt.Printf("\n[!] If audience devices cannot connect to port %d, check firewall:\n", port)
	switch runtime.GOOS {
	case "linux":
		fmt.Printf("    - UFW:       sudo ufw allow %d/tcp\n", port)
		fmt.Printf("    - Firewalld: sudo firewall-cmd --add-port=%d/tcp --permanent && sudo firewall-cmd --reload\n", port)
	case "darwin":
		fmt.Printf("    - macOS: System Settings -> Network -> Firewall -> Allow incoming connections for Beamcast\n")
	case "windows":
		fmt.Printf("    - Windows: Settings -> Windows Defender Firewall -> Allow an app through firewall\n")
	}
	fmt.Println("    - Wi-Fi Hotspot: If on enterprise Wi-Fi with client isolation, use a mobile hotspot.")
	fmt.Println()
}
