import React from 'react'
import { Users } from 'lucide-react'

interface ViewerCountBadgeProps {
  count: number
  isStreaming: boolean
}

export const ViewerCountBadge: React.FC<ViewerCountBadgeProps> = ({ count, isStreaming }) => {
  return (
    <div className="bg-paper-card border-3 border-black p-4 md:p-6 shadow-brutal flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <div className="bg-primary text-white p-3 md:p-4 border-2 border-black shadow-brutal-sm">
          <Users className="w-6 h-6 md:w-8 md:h-8" />
        </div>
        <div>
          <div className="text-xs uppercase font-black tracking-wider text-gray-700">
            Live Audience
          </div>
          <div className="text-3xl md:text-5xl font-black font-mono tracking-tight text-black">
            {count}
          </div>
        </div>
      </div>

      <div className="text-right">
        <span
          className={`inline-block px-3 py-1 border-2 border-black text-xs font-black uppercase shadow-brutal-sm ${
            isStreaming
              ? 'bg-success text-white animate-pulse'
              : 'bg-paper-dark text-black'
          }`}
        >
          {isStreaming ? 'Broadcasting' : 'Standby'}
        </span>
      </div>
    </div>
  )
}
