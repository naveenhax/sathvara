import { useState, useEffect, useRef } from 'react'
import { useProjectStore } from '../store/projectStore.js'
import { getProjects } from '../api/client.js'

export default function ProjectSwitcher({ onNewProject }) {
  const { activeProject, setActiveProject } = useProjectStore()
  const [open, setOpen] = useState(false)
  const [projects, setProjects] = useState([])
  const ref = useRef(null)

  useEffect(() => {
    if (open) {
      getProjects().then(r => setProjects(r.data?.data || []))
    }
  }, [open])

  useEffect(() => {
    function handleClick(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  return (
    <div className="project-switcher" ref={ref}>
      <button className="project-switcher-btn" onClick={() => setOpen(!open)} id="project-switcher-btn">
        {activeProject ? (
          <>
            <span>{activeProject.name}</span>
            <span className="domain">{activeProject.domain}</span>
          </>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>Select Project</span>
        )}
        <span className="arrow">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="project-switcher-dropdown">
          {projects.map(p => (
            <div
              key={p._id}
              className={`project-switcher-item ${activeProject?._id === p._id ? 'active' : ''}`}
              onClick={() => {
                setActiveProject(p)
                setOpen(false)
              }}
            >
              <span className="name">{p.name}</span>
              <span className="domain">{p.domain}</span>
            </div>
          ))}
          {projects.length === 0 && (
            <div style={{ padding: '12px 16px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              No projects yet
            </div>
          )}
          <div className="project-switcher-new" onClick={() => { setOpen(false); onNewProject?.() }}>
            ＋ New Project
          </div>
        </div>
      )}
    </div>
  )
}
