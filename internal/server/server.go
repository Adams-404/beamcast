package server

import (
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"strings"

	"github.com/Adams-404/beamcast/internal/network"
	"github.com/Adams-404/beamcast/internal/signaling"
)

// Config configures the HTTP server.
type Config struct {
	Host             string
	Port             int
	LANInfo          *network.InterfaceInfo
	DefaultRoom      string
	FrontendFS       fs.FS
	UseHTTPS         bool
	CertFile         string
	KeyFile          string
	DisableTerminalQR bool
}

// InfoResponse provides runtime details to client applications.
type InfoResponse struct {
	Version        string   `json:"version"`
	LANIP          string   `json:"lanIp"`
	InterfaceName  string   `json:"interfaceName"`
	Port           int      `json:"port"`
	DefaultRoom    string   `json:"defaultRoom"`
	UseHTTPS       bool     `json:"useHttps"`
	AllInterfaces  []string `json:"allInterfaces"`
}

// Server encapsulates the HTTP server and routing.
type Server struct {
	cfg Config
	hub *signaling.Hub
}

// NewServer creates a new Server instance.
func NewServer(cfg Config, hub *signaling.Hub) *Server {
	return &Server{
		cfg: cfg,
		hub: hub,
	}
}

// Handler returns the root HTTP handler for the server.
func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()

	// WebSocket signaling endpoint
	mux.HandleFunc("/ws", s.hub.ServeWS)

	// API Info endpoint
	mux.HandleFunc("/api/info", s.handleAPIInfo)

	// Static asset and SPA fallback handler
	if s.cfg.FrontendFS != nil {
		fileServer := http.FileServer(http.FS(s.cfg.FrontendFS))

		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			path := strings.TrimPrefix(r.URL.Path, "/")

			// Check if file exists in the embedded filesystem
			if path != "" {
				if f, err := s.cfg.FrontendFS.Open(path); err == nil {
					_ = f.Close()
					fileServer.ServeHTTP(w, r)
					return
				}
			}

			// SPA fallback: return index.html for client routes like /r/:roomName
			indexFile, err := s.cfg.FrontendFS.Open("index.html")
			if err != nil {
				http.Error(w, "index.html not found", http.StatusNotFound)
				return
			}
			defer indexFile.Close()

			stat, _ := indexFile.Stat()
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			http.ServeContent(w, r, "index.html", stat.ModTime(), indexFile.(interface {
				Read([]byte) (int, error)
				Seek(int64, int) (int64, error)
			}))
		})
	} else {
		// Development placeholder when frontend is not yet embedded
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprintf(w, `<!DOCTYPE html>
<html>
<head><title>Beamcast</title></head>
<body style="font-family:sans-serif;background:#FAF7F2;padding:40px;">
  <h1>Beamcast LAN Screen Share</h1>
  <p>Backend is active. Frontend build pending.</p>
  <p>Connected to LAN IP: <strong>%s:%d</strong></p>
</body>
</html>`, s.cfg.LANInfo.IP.String(), s.cfg.Port)
		})
	}

	return mux
}

func (s *Server) handleAPIInfo(w http.ResponseWriter, r *http.Request) {
	allIfaces := network.ListAllLANInterfaces()
	var ifaceNames []string
	for _, iface := range allIfaces {
		ifaceNames = append(ifaceNames, fmt.Sprintf("%s (%s)", iface.IP.String(), iface.Name))
	}

	info := InfoResponse{
		Version:       "1.0.0",
		LANIP:         s.cfg.LANInfo.IP.String(),
		InterfaceName: s.cfg.LANInfo.Name,
		Port:          s.cfg.Port,
		DefaultRoom:   s.cfg.DefaultRoom,
		UseHTTPS:      s.cfg.UseHTTPS,
		AllInterfaces: ifaceNames,
	}

	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(info); err != nil {
		log.Printf("[Server] Error encoding API info: %v", err)
	}
}
