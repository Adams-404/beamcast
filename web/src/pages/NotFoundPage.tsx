import React from 'react'
import { HelpCircle, ArrowLeft } from 'lucide-react'
import { Header } from '../components/Header'

interface NotFoundPageProps {
  attemptedPath?: string
}

export const NotFoundPage: React.FC<NotFoundPageProps> = ({ attemptedPath }) => {
  return (
    <div className="min-h-screen bg-paper-milk flex flex-col font-sans">
      <Header />

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="bg-paper-card border-3 border-black p-8 shadow-brutal max-w-md w-full text-center">
          <div className="inline-flex p-4 bg-accent text-white border-2 border-black shadow-brutal-sm mb-4">
            <HelpCircle className="w-10 h-10" />
          </div>

          <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight mb-2">
            Room Not Found
          </h1>

          <p className="text-sm font-bold text-gray-700 mb-6">
            The path <span className="font-mono text-primary font-black">{attemptedPath || window.location.pathname}</span> is not an active room.
          </p>

          <div className="space-y-3">
            <a
              href="/"
              className="w-full inline-flex items-center justify-center space-x-2 py-3 px-6 bg-primary text-white border-2 border-black font-black text-sm uppercase btn-brutal shadow-brutal"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Go to Host Dashboard</span>
            </a>

            <p className="text-xs font-mono text-gray-500 pt-2">
              To join a presentation, please scan the QR code from the presenter or enter a valid room link like /r/room-name.
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
