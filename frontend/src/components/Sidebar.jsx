import { NavLink } from 'react-router-dom'
import { useProjectStore } from '../store/projectStore.js'
import { LayoutDashboard, FolderKanban, Zap, ShieldAlert, Settings } from 'lucide-react'

const NAV_ITEMS = [
  { section: 'OVERVIEW', items: [
    { to: '/', icon: <LayoutDashboard size={16} strokeWidth={2.5} />, label: 'Dashboard' },
    { to: '/projects', icon: <FolderKanban size={16} strokeWidth={2.5} />, label: 'Projects' },
  ]},
  { section: 'OPERATIONS', items: [
    { to: '/execute', icon: <Zap size={16} strokeWidth={2.5} />, label: 'Execute' },
    { to: '/findings', icon: <ShieldAlert size={16} strokeWidth={2.5} />, label: 'Findings' },
  ]},
  { section: 'SYSTEM', items: [
    { to: '/config', icon: <Settings size={16} strokeWidth={2.5} />, label: 'Config' },
  ]},
]

export default function Sidebar() {
  const { activeProject } = useProjectStore()

  return (
    <aside className="sidebar">
      <div className="sidebar-logo" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <h1 style={{ color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>SATHVARA</h1>
        <div className="subtitle" style={{ color: 'var(--text-muted)' }}>ATTACK SURFACE MANAGEMENT</div>
      </div>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map(section => (
          <div key={section.section}>
            <div className="nav-section-label">{section.section}</div>
            {section.items.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                end={item.to === '/'}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {activeProject && (
        <div className="active-project-display">
          <div className="label">ACTIVE TARGET</div>
          <div className="project-name">{activeProject.name}</div>
          <div className="project-domain">{activeProject.domain}</div>
        </div>
      )}

      <div className="sidebar-footer">
        <div className="db-status">
          <span className="db-dot"></span>
          MONGO CONNECTED
        </div>
      </div>
    </aside>
  )
}
