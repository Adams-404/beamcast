import React from 'react'
import { AlertTriangle, ExternalLink } from 'lucide-react'

export const SecureContextBanner: React.FC = () => {
  // Check if secure context is available
  const isSecure = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'

  if (isSecure) {
    return null
  }

  const localhostUrl = `http://localhost:${window.location.port || '8080'}${window.location.pathname}`

  return (
    <div className="w-full bg-accent text-black border-b-3 border-black p-4 shadow-brutal-sm">
      <div className="max-w-6xl mx-auto flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center space-x-3">
          <div className="bg-white p-2 border-2 border-black shadow-brutal-sm">
            <AlertTriangle className="w-5 h-5 text-black" />
          </div>
          <div>
            <div className="font-black text-sm uppercase tracking-wide">
              Secure Context Warning (getDisplayMedia)
            </div>
            <div className="text-xs font-bold text-black/90">
              Screen capture requires localhost or HTTPS. You are accessing via LAN IP. Open on localhost to share your screen.
            </div>
          </div>
        </div>
        <a
          href={localhostUrl}
          className="bg-white text-black px-4 py-2 border-2 border-black font-black text-xs uppercase flex items-center space-x-1.5 btn-brutal shadow-brutal-sm"
        >
          <span>Open on Localhost</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  )
}
