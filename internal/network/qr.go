package network

import (
	"fmt"
	"io"
	"os"

	qrcode "github.com/skip2/go-qrcode"
)

// PrintTerminalQR renders an ASCII QR code of the given URL to stdout.
func PrintTerminalQR(url string) {
	PrintTerminalQRTo(os.Stdout, url)
}

// PrintTerminalQRTo renders an ASCII QR code of the given URL to the specified writer.
func PrintTerminalQRTo(w io.Writer, url string) {
	qr, err := qrcode.New(url, qrcode.Medium)
	if err != nil {
		fmt.Fprintf(w, "Could not generate terminal QR code: %v\n", err)
		return
	}

	// ToString(true) produces an inverted ASCII art block representation suitable for dark/light terminals
	ascii := qr.ToSmallString(false)
	fmt.Fprintln(w, ascii)
}
