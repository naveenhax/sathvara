import { useState, useEffect } from 'react'
import ProjectSwitcher from './ProjectSwitcher.jsx'
import { Sun, Moon } from 'lucide-react'

export default function Topbar({ title }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('sathvara_theme') || 'dark')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('sathvara_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark')

  return (
    <header className="topbar">
      <div className="topbar-title-wrapper">
        <h2 className="topbar-title">{title}</h2>
      </div>
      <div className="topbar-right">
        <button 
          onClick={toggleTheme} 
          className="btn btn-ghost"
          style={{ padding: '8px', opacity: 0.8 }}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? <Sun size={20} strokeWidth={1.5} /> : <Moon size={20} strokeWidth={1.5} />}
        </button>
        <ProjectSwitcher onNewProject={() => {
          // Navigate to projects page for creation
          window.location.href = '/projects'
        }} />
      </div>
    </header>
  )
}
