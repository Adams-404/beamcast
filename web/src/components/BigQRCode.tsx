import React, { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Copy, Check, Maximize2, X } from 'lucide-react'

interface BigQRCodeProps {
  url: string
  roomName: string
}

export const BigQRCode: React.FC<BigQRCodeProps> = ({ url, roomName }) => {
  const [copied, setCopied] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <>
      <div className="bg-paper-card border-3 border-black p-6 shadow-brutal flex flex-col items-center text-center">
        <div className="w-full flex items-center justify-between mb-4">
          <span className="text-xs uppercase font-black tracking-wider bg-accent text-white px-2 py-1 border border-black shadow-brutal-sm">
            Scan to Join
          </span>
          <button
            onClick={() => setIsFullscreen(true)}
            title="Expand QR Code"
            className="p-1.5 border-2 border-black bg-paper-milk hover:bg-primary hover:text-white btn-brutal shadow-brutal-sm"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* QR Code Container */}
        <div className="bg-white p-4 border-3 border-black shadow-brutal mb-4 cursor-pointer" onClick={() => setIsFullscreen(true)}>
          <QRCodeSVG
            value={url}
            size={220}
            level="M"
            includeMargin={false}
          />
        </div>

        {/* URL Display and Copy */}
        <div className="w-full mt-2">
          <div className="text-xs font-bold text-gray-700 uppercase mb-1">Audience URL</div>
          <div className="flex items-center space-x-2">
            <input
              type="text"
              readOnly
              value={url}
              className="w-full bg-paper-milk font-mono text-sm px-3 py-2 border-2 border-black font-bold focus:outline-none select-all"
            />
            <button
              onClick={handleCopy}
              className="px-3 py-2 bg-primary text-white border-2 border-black font-bold flex items-center space-x-1 btn-brutal shadow-brutal-sm shrink-0"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span className="text-xs uppercase">{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Modal for Podium Presentation */}
      {isFullscreen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-paper-milk border-4 border-black p-8 shadow-brutal-xl max-w-lg w-full flex flex-col items-center text-center relative">
            <button
              onClick={() => setIsFullscreen(false)}
              className="absolute top-4 right-4 p-2 bg-danger text-white border-2 border-black btn-brutal shadow-brutal-sm"
            >
              <X className="w-6 h-6" />
            </button>

            <h2 className="text-3xl font-black uppercase mb-1 tracking-tight">Scan To Watch</h2>
            <p className="text-sm font-bold text-gray-700 mb-6 font-mono">
              Room: <span className="text-primary">{roomName}</span>
            </p>

            <div className="bg-white p-6 border-4 border-black shadow-brutal mb-6">
              <QRCodeSVG
                value={url}
                size={300}
                level="M"
                includeMargin={false}
              />
            </div>

            <div className="w-full bg-white p-3 border-2 border-black font-mono text-base font-black select-all">
              {url}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
