import React, { useState, useEffect } from 'react'
import { HostDashboard } from './pages/HostDashboard'
import { ViewerPage } from './pages/ViewerPage'
import { NotFoundPage } from './pages/NotFoundPage'

export const App: React.FC = () => {
  const [currentPath, setCurrentPath] = useState(window.location.pathname)

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  // Route: /r/:roomName -> Viewer Page
  const viewerMatch = currentPath.match(/^\/r\/([a-zA-Z0-9-_]+)\/?$/)
  if (viewerMatch) {
    const roomName = viewerMatch[1]
    return <ViewerPage roomName={roomName} />
  }

  // Route: /host/:roomName -> Host Dashboard with preset room
  const hostMatch = currentPath.match(/^\/host\/([a-zA-Z0-9-_]+)\/?$/)
  if (hostMatch) {
    const roomName = hostMatch[1]
    return <HostDashboard initialRoom={roomName} />
  }

  // Route: / -> Default Host Dashboard
  if (currentPath === '/' || currentPath === '') {
    return <HostDashboard />
  }

  // Fallback: Helpful Not Found Page (never blank screen)
  return <NotFoundPage attemptedPath={currentPath} />
}

export default App
