import React from 'react'
import { Radio, Wifi } from 'lucide-react'

interface HeaderProps {
  lanIp?: string
  port?: number
  isConnected?: boolean
  roomName?: string
}

export const Header: React.FC<HeaderProps> = ({ lanIp, port, isConnected, roomName }) => {
  return (
    <header className="w-full bg-paper-milk border-b-3 border-black py-3 px-4 md:px-8">
      <div className="max-w-6xl mx-auto flex items-center justify-between flex-wrap gap-3">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <a href="/" className="flex items-center space-x-2 no-underline text-black group">
            <div className="bg-primary text-white p-2 border-2 border-black shadow-brutal-sm font-black flex items-center justify-center">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <span className="text-xl md:text-2xl font-black tracking-tight uppercase">
                Beamcast
              </span>
              <span className="ml-2 text-xs font-bold uppercase bg-accent text-white px-1.5 py-0.5 border border-black shadow-brutal-sm">
                LAN
              </span>
            </div>
          </a>
        </div>

        {/* Status Badges */}
        <div className="flex items-center space-x-2 sm:space-x-4 text-xs font-bold">
          {lanIp && (
            <div className="hidden sm:flex items-center space-x-1.5 bg-paper-card px-3 py-1.5 border-2 border-black shadow-brutal-sm">
              <Wifi className="w-4 h-4 text-primary" />
              <span className="font-mono">{lanIp}:{port || 8080}</span>
            </div>
          )}

          {roomName && (
            <div className="bg-paper-card px-3 py-1.5 border-2 border-black shadow-brutal-sm">
              Room: <span className="text-primary font-mono font-black">{roomName}</span>
            </div>
          )}

          <div className="flex items-center space-x-1.5 bg-paper-card px-2.5 py-1.5 border-2 border-black shadow-brutal-sm">
            <span
              className={`w-2.5 h-2.5 rounded-full border border-black ${
                isConnected ? 'bg-success animate-ping' : 'bg-danger'
              }`}
            />
            <span className="uppercase text-[11px] font-black">
              {isConnected ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}
