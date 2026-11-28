package network

import (
	"fmt"
	"net"
	"strings"
)

// InterfaceInfo contains details about a discovered network interface.
type InterfaceInfo struct {
	Name      string
	IP        net.IP
	IsWiFi    bool
	IsDefault bool
}

// FindPrimaryLANIP discovers the best local IPv4 address for hosting the Beamcast LAN stream.
// It filters out loopbacks, down interfaces, docker, veth, virbr, and virtual bridge interfaces.
func FindPrimaryLANIP(preferredInterface string) (*InterfaceInfo, error) {
	interfaces, err := net.Interfaces()
	if err != nil {
		return nil, fmt.Errorf("failed to read network interfaces: %w", err)
	}

	var candidates []InterfaceInfo

	for _, iface := range interfaces {
		// Ignore interfaces that are down or are loopbacks
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
			continue
		}

		nameLower := strings.ToLower(iface.Name)

		// Filter out known virtual / container / bridge interfaces
		if isVirtualInterface(nameLower) {
			continue
		}

		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}

		for _, addr := range addrs {
			ipNet, ok := addr.(*net.IPNet)
			if !ok {
				continue
			}

			ip := ipNet.IP.To4()
			if ip == nil || ip.IsLoopback() || ip.IsLinkLocalUnicast() {
				continue
			}

			// We are looking for private IPv4 addresses
			if isPrivateIPv4(ip) {
				isWiFi := isWiFiInterface(nameLower)
				info := InterfaceInfo{
					Name:   iface.Name,
					IP:     ip,
					IsWiFi: isWiFi,
				}
				candidates = append(candidates, info)
			}
		}
	}

	if len(candidates) == 0 {
		// Fallback to loopback if no valid LAN interface is detected
		return &InterfaceInfo{
			Name:      "lo",
			IP:        net.ParseIP("127.0.0.1"),
			IsWiFi:    false,
			IsDefault: true,
		}, nil
	}

	// If user explicitly requested an interface name, check if it matches
	if preferredInterface != "" {
		for _, c := range candidates {
			if strings.EqualFold(c.Name, preferredInterface) {
				c.IsDefault = true
				return &c, nil
			}
		}
	}

	// Score candidates: prioritize Wi-Fi, then Ethernet
	bestIndex := 0
	highestScore := -1

	for i, c := range candidates {
		score := 0
		nameLower := strings.ToLower(c.Name)

		// Wi-Fi is most common for laptop presentations
		if c.IsWiFi {
			score += 50
		} else if strings.HasPrefix(nameLower, "eth") || strings.HasPrefix(nameLower, "en") {
			score += 30
		}

		// Prefer standard 192.168.x.x home/hotspot networks
		if strings.HasPrefix(c.IP.String(), "192.168.") {
			score += 10
		} else if strings.HasPrefix(c.IP.String(), "10.") {
			score += 5
		}

		if score > highestScore {
			highestScore = score
			bestIndex = i
		}
	}

	selected := candidates[bestIndex]
	selected.IsDefault = true
	return &selected, nil
}

// ListAllLANInterfaces returns all usable private IPv4 network interfaces found.
func ListAllLANInterfaces() []InterfaceInfo {
	var list []InterfaceInfo
	interfaces, err := net.Interfaces()
	if err != nil {
		return list
	}

	for _, iface := range interfaces {
		if iface.Flags&net.FlagUp == 0 || iface.Flags&net.FlagLoopback != 0 {
			continue
		}
		if isVirtualInterface(strings.ToLower(iface.Name)) {
			continue
		}
		addrs, err := iface.Addrs()
		if err != nil {
			continue
		}
		for _, addr := range addrs {
			ipNet, ok := addr.(*net.IPNet)
			if !ok {
				continue
			}
			ip := ipNet.IP.To4()
			if ip != nil && isPrivateIPv4(ip) {
				list = append(list, InterfaceInfo{
					Name:   iface.Name,
					IP:     ip,
					IsWiFi: isWiFiInterface(strings.ToLower(iface.Name)),
				})
			}
		}
	}
	return list
}

func isVirtualInterface(name string) bool {
	prefixes := []string{
		"docker", "br-", "veth", "virbr", "vmnet", "vboxnet",
		"flannel", "cni", "tailscale", "tun", "tap", "wg",
	}
	for _, p := range prefixes {
		if strings.HasPrefix(name, p) {
			return true
		}
	}
	return false
}

func isWiFiInterface(name string) bool {
	prefixes := []string{"wl", "wlan", "wifi", "wlp"}
	for _, p := range prefixes {
		if strings.HasPrefix(name, p) {
			return true
		}
	}
	return false
}

func isPrivateIPv4(ip net.IP) bool {
	if ip4 := ip.To4(); ip4 != nil {
		return ip4[0] == 10 ||
			(ip4[0] == 172 && ip4[1] >= 16 && ip4[1] <= 31) ||
			(ip4[0] == 192 && ip4[1] == 168)
	}
	return false
}
