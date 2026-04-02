import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'

const TITLES = {
  '/': 'Dashboard',
  '/projects': 'Projects',
  '/execute': 'Execute Scan',
  '/findings': 'Findings',
  '/config': 'Configuration',
}

export default function Layout() {
  const location = useLocation()
  const title = TITLES[location.pathname] || 'SATHVARA'

  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-area">
        <Topbar title={title} />
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
