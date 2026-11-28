package main

import (
	"context"
	"crypto/tls"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/Adams-404/beamcast/internal/frontend"
	"github.com/Adams-404/beamcast/internal/network"
	"github.com/Adams-404/beamcast/internal/server"
	"github.com/Adams-404/beamcast/internal/signaling"
)

const banner = `
  ____  _____    _    __  __  ____    _    ____ _____ 
 | __ )| ____|  / \  |  \/  |/ ___|  / \  / ___|_   _|
 |  _ \|  _|   / _ \ | |\/| | |     / _ \ \___ \ | |  
 | |_) | |___ / ___ \| |  | | |___ / ___ \ ___) || |  
 |____/|_____/_/   \_\_|  |_|\____/_/   \_\____/ |_|  
`

func main() {
	// Flags and environment variables
	portFlag := flag.Int("port", getEnvInt("BEAMCAST_PORT", 8080), "Server listening port")
	hostFlag := flag.String("host", getEnvString("BEAMCAST_HOST", "0.0.0.0"), "Bind address")
	ifaceFlag := flag.String("interface", getEnvString("BEAMCAST_INTERFACE", ""), "Network interface to use")
	roomFlag := flag.String("room", getEnvString("BEAMCAST_DEFAULT_ROOM", "presentation"), "Default room name")
	httpsFlag := flag.Bool("https", getEnvBool("BEAMCAST_HTTPS", false), "Enable HTTPS with self-signed certificate")
	certFlag := flag.String("cert", getEnvString("BEAMCAST_TLS_CERT", ""), "Path to TLS certificate file")
	keyFlag := flag.String("key", getEnvString("BEAMCAST_TLS_KEY", ""), "Path to TLS key file")
	noQRFlag := flag.Bool("no-qr", getEnvBool("BEAMCAST_NO_QR", false), "Disable terminal QR code")
	flag.Parse()

	fmt.Print(banner)
	fmt.Println("  LAN-First Screen Sharing for Presentations and Classrooms")
	fmt.Println("  ---------------------------------------------------------")

	// 1. Discover primary LAN IP
	lanInfo, err := network.FindPrimaryLANIP(*ifaceFlag)
	if err != nil {
		log.Fatalf("[Error] Failed to detect LAN IP: %v", err)
	}

	protocol := "http"
	if *httpsFlag {
		protocol = "https"
	}

	localhostURL := fmt.Sprintf("%s://localhost:%d", protocol, *portFlag)
	audienceURL := fmt.Sprintf("%s://%s:%d/r/%s", protocol, lanInfo.IP.String(), *portFlag, *roomFlag)

	fmt.Printf("\n [✓] Detected Active Interface: %s (%s, isWiFi: %v)\n", lanInfo.Name, lanInfo.IP.String(), lanInfo.IsWiFi)
	fmt.Printf(" [✓] Localhost Presenter URL:    %s\n", localhostURL)
	fmt.Printf(" [✓] Audience Join URL:          %s\n", audienceURL)

	// 2. Terminal QR Code
	if !*noQRFlag {
		fmt.Println("\n Scan from phone or tablet on the same Wi-Fi to join:")
		network.PrintTerminalQR(audienceURL)
	}

	// 3. Port check & firewall tips
	if err := network.CheckPortAvailable(*hostFlag, *portFlag); err != nil {
		fmt.Printf("\n[!] Warning: Port %d might already be in use: %v\n", *portFlag, err)
	}
	network.PrintFirewallAdvice(*portFlag)

	// 4. Load embedded frontend assets
	distFS, err := frontend.FS()
	if err != nil {
		log.Printf("[Warning] Embedded frontend not available: %v", err)
	}

	// 5. Initialize signaling hub & HTTP server
	hub := signaling.NewHub()
	srvConfig := server.Config{
		Host:             *hostFlag,
		Port:             *portFlag,
		LANInfo:          lanInfo,
		DefaultRoom:      *roomFlag,
		FrontendFS:       distFS,
		UseHTTPS:         *httpsFlag,
		CertFile:         *certFlag,
		KeyFile:          *keyFlag,
		DisableTerminalQR: *noQRFlag,
	}

	srv := server.NewServer(srvConfig, hub)
	addr := fmt.Sprintf("%s:%d", *hostFlag, *portFlag)

	httpServer := &http.Server{
		Addr:         addr,
		Handler:      srv.Handler(),
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	// 6. Handle HTTPS self-signed cert if enabled
	if *httpsFlag {
		certFile := *certFlag
		keyFile := *keyFlag
		if certFile == "" || keyFile == "" {
			certFile = "certs/beamcast-cert.pem"
			keyFile = "certs/beamcast-key.pem"
			if err := server.GenerateSelfSignedCert(lanInfo.IP, certFile, keyFile); err != nil {
				log.Fatalf("[Error] Failed to generate self-signed certificate: %v", err)
			}
			fmt.Printf(" [✓] Generated self-signed TLS cert: %s and %s\n", certFile, keyFile)
		}

		httpServer.TLSConfig = &tls.Config{
			MinVersion: tls.VersionTLS12,
		}

		go func() {
			fmt.Printf(" [✓] Beamcast server listening on %s (HTTPS)\n\n", addr)
			if err := httpServer.ListenAndServeTLS(certFile, keyFile); err != nil && err != http.ErrServerClosed {
				log.Fatalf("[Error] HTTPS server error: %v", err)
			}
		}()
	} else {
		go func() {
			fmt.Printf(" [✓] Beamcast server listening on %s (HTTP)\n\n", addr)
			if err := httpServer.ListenAndServe(); err != nil && err != http.ErrServerClosed {
				log.Fatalf("[Error] HTTP server error: %v", err)
			}
		}()
	}

	// 7. Wait for interrupt signal for graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, os.Interrupt, syscall.SIGTERM)
	<-quit

	fmt.Println("\n [!] Shutting down Beamcast gracefully...")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := httpServer.Shutdown(ctx); err != nil {
		log.Printf("[Error] Server forced to shutdown: %v", err)
	}
	fmt.Println(" [✓] Beamcast stopped cleanly.")
}

func getEnvString(key, fallback string) string {
	if val := os.Getenv(key); val != "" {
		return val
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if val := os.Getenv(key); val != "" {
		if i, err := strconv.Atoi(val); err == nil {
			return i
		}
	}
	return fallback
}

func getEnvBool(key string, fallback bool) bool {
	if val := os.Getenv(key); val != "" {
		if b, err := strconv.ParseBool(val); err == nil {
			return b
		}
	}
	return fallback
}
