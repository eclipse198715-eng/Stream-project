import React, { useState } from 'react'
import { Home } from './pages/Home'
import { LocalVideoPlayer } from './pages/LocalVideoPlayer'
import './styles/main.css'

type Page = 'home' | 'local-video'

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('home')

  const renderPage = () => {
    switch (currentPage) {
      case 'local-video':
        return <LocalVideoPlayer />
      case 'home':
      default:
        return <Home />
    }
  }

  return (
    <div className="app">
      <nav className="app-navigation">
        <div className="nav-container">
          <div className="nav-brand">
            <i className="fas fa-video"></i>
            <span>Stream Viewer</span>
          </div>
          <div className="nav-links">
            <button 
              className={`nav-link ${currentPage === 'home' ? 'active' : ''}`}
              onClick={() => setCurrentPage('home')}
            >
              <i className="fas fa-home"></i>
              Стримы
            </button>
            <button 
              className={`nav-link ${currentPage === 'local-video' ? 'active' : ''}`}
              onClick={() => setCurrentPage('local-video')}
            >
              <i className="fas fa-upload"></i>
              Локальное видео
            </button>
          </div>
        </div>
      </nav>
      
      <main className="app-main">
        {renderPage()}
      </main>
    </div>
  )
}

export default App 