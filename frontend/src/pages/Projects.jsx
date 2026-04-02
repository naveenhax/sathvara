import { useState, useEffect } from 'react'
import { useProjectStore } from '../store/projectStore.js'
import { getProjects, createProject, deleteProject } from '../api/client.js'
import toast from 'react-hot-toast'

export default function Projects() {
  const { activeProject, setActiveProject } = useProjectStore()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [showDelete, setShowDelete] = useState(null)
  const [form, setForm] = useState({ name: '', domain: '', description: '', tags: '' })

  const loadProjects = async () => {
    setLoading(true)
    try {
      const res = await getProjects()
      setProjects(res.data?.data || [])
    } catch (e) {
      toast.error('Failed to load projects')
    }
    setLoading(false)
  }

  useEffect(() => { loadProjects() }, [])

  const handleCreate = async () => {
    if (!form.name || !form.domain) {
      toast.error('Name and domain are required')
      return
    }
    try {
      const tags = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : []
      const res = await createProject({ ...form, tags })
      const newProject = res.data?.data
      toast.success('Project created')
      setShowCreate(false)
      setForm({ name: '', domain: '', description: '', tags: '' })
      if (!activeProject) {
        setActiveProject(newProject)
      }
      loadProjects()
    } catch (e) {
      toast.error('Failed to create project')
    }
  }

  const handleDelete = async (id) => {
    try {
      await deleteProject(id)
      toast.success('Project deleted')
      if (activeProject?._id === id) {
        setActiveProject(null)
      }
      setShowDelete(null)
      loadProjects()
    } catch (e) {
      toast.error('Failed to delete project')
    }
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString() : 'N/A'

  if (loading) {
    return <div className="loading-center"><div className="spinner"></div></div>
  }

  return (
    <div>
      <div className="action-bar">
        <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-project-btn">
          ＋ New Project
        </button>
        <div className="spacer"></div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {projects.length} project{projects.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="panel">
        <table className="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Domain</th>
              <th>Findings</th>
              <th>Tags</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    <div className="empty-icon">🎯</div>
                    <div className="empty-title">No Targets</div>
                    <div className="empty-desc">Create your first project to begin scanning</div>
                  </div>
                </td>
              </tr>
            ) : (
              projects.map(p => (
                <tr key={p._id} className={activeProject?._id === p._id ? 'project-row-active' : ''}>
                  <td>
                    <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.name}</span>
                  </td>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>{p.domain}</span>
                  </td>
                  <td>
                    <span className={`findings-badge ${p.findings_count === 0 ? 'zero' : ''}`}>
                      {p.findings_count || 0}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {(p.tags || []).map((t, i) => (
                        <span key={i} className="tag">{t}</span>
                      ))}
                    </div>
                  </td>
                  <td>{formatDate(p.created_at)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        className="btn btn-ghost btn-sm"
                        onClick={() => setActiveProject(p)}
                        style={activeProject?._id === p._id ? { color: 'var(--ice-primary)' } : {}}
                      >
                        {activeProject?._id === p._id ? '● Active' : 'Activate'}
                      </button>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => setShowDelete(p)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowCreate(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2>New Project</h2>
              <button className="modal-close" onClick={() => setShowCreate(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="input-group">
                <label className="input-label">Project Name</label>
                <input
                  className="input-field"
                  placeholder="e.g. HackerOne Target"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  id="project-name-input"
                />
              </div>
              <div className="input-group">
                <label className="input-label">Domain</label>
                <input
                  className="input-field"
                  placeholder="e.g. example.com"
                  value={form.domain}
                  onChange={e => setForm({ ...form, domain: e.target.value })}
                  id="project-domain-input"
                />
              </div>
              <div className="input-group">
                <label className="input-label">Description</label>
                <input
                  className="input-field"
                  placeholder="Optional description"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="input-group">
                <label className="input-label">Tags (comma-separated)</label>
                <input
                  className="input-field"
                  placeholder="e.g. bugbounty, hackerone, web"
                  value={form.tags}
                  onChange={e => setForm({ ...form, tags: e.target.value })}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleCreate} id="create-project-submit">Create</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {showDelete && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowDelete(null)}>
          <div className="modal">
            <div className="modal-header">
              <h2>Confirm Delete</h2>
              <button className="modal-close" onClick={() => setShowDelete(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                This will permanently delete <strong>{showDelete.name}</strong> and all associated
                scans, findings, logs, and configuration. This cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowDelete(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={() => handleDelete(showDelete._id)}>
                Delete Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
