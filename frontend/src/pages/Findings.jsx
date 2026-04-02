import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '../store/projectStore.js'
import { getFindings, exportFindings, clearFindings } from '../api/client.js'
import toast from 'react-hot-toast'
import { Search } from 'lucide-react'

export default function Findings() {
  const navigate = useNavigate()
  const { activeProject } = useProjectStore()
  const [findings, setFindings] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(null)
  const [showClear, setShowClear] = useState(false)

  // Filters
  const [severity, setSeverity] = useState('')
  const [type, setType] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const limit = 50

  useEffect(() => {
    if (!activeProject) {
      toast('Select a target project first', { icon: '🎯' })
      navigate('/projects')
      return
    }
    loadFindings()
  }, [activeProject, severity, type, search, page])

  const loadFindings = async () => {
    if (!activeProject) return
    setLoading(true)
    try {
      const params = { skip: page * limit, limit }
      if (severity) params.severity = severity
      if (type) params.type = type
      if (search) params.search = search

      const res = await getFindings(activeProject._id, params)
      setFindings(res.data?.data?.findings || [])
      setTotal(res.data?.data?.total || 0)
    } catch (e) {
      toast.error('Failed to load findings')
    }
    setLoading(false)
  }

  const handleExport = async (format) => {
    try {
      const res = await exportFindings(activeProject._id, format)
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `findings_${activeProject.domain}.${format}`
      a.click()
      URL.revokeObjectURL(url)
      toast.success(`Exported as ${format.toUpperCase()}`)
    } catch (e) {
      toast.error('Export failed')
    }
  }

  const handleClear = async () => {
    try {
      await clearFindings(activeProject._id)
      toast.success('All findings cleared')
      setShowClear(false)
      loadFindings()
    } catch (e) {
      toast.error('Failed to clear findings')
    }
  }

  const formatTime = (ts) => {
    if (!ts) return ''
    return new Date(ts).toLocaleString()
  }

  const uniqueTypes = [...new Set(findings.map(f => f.type))].sort()

  return (
    <div>
      {/* Filter Bar */}
      <div className="filter-bar">
        <select value={severity} onChange={e => { setSeverity(e.target.value); setPage(0) }} id="severity-filter">
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
          <option value="info">Info</option>
        </select>

        <select value={type} onChange={e => { setType(e.target.value); setPage(0) }} id="type-filter">
          <option value="">All Types</option>
          <option value="xss_reflected">XSS Reflected</option>
          <option value="sqli_error">SQLi Error</option>
          <option value="sqli_timebased">SQLi Time-based</option>
          <option value="nosqli">NoSQLi</option>
          <option value="ssrf">SSRF</option>
          <option value="lfi">LFI</option>
          <option value="open_redirect">Open Redirect</option>
          <option value="cors_misconfiguration">CORS Misconfig</option>
          <option value="prototype_pollution">Proto Pollution</option>
          <option value="git_exposure">Git Exposure</option>
          <option value="js_secret">JS Secret</option>
          <option value="nuclei">Nuclei</option>
          <option value="subdomain">Subdomain</option>
        </select>

        <div className="filter-search">
          <input
            className="input-field"
            placeholder="Search URL, detail, type..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(0) }}
            id="findings-search"
          />
        </div>

        <button className="btn btn-secondary btn-sm" onClick={() => handleExport('csv')}>↓ CSV</button>
        <button className="btn btn-secondary btn-sm" onClick={() => handleExport('json')}>↓ JSON</button>
        <button className="btn btn-danger btn-sm" onClick={() => setShowClear(true)}>Clear All</button>
      </div>

      {/* Results count */}
      <div style={{
        marginBottom: '12px',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.72rem',
        color: 'var(--text-muted)'
      }}>
        {total} finding{total !== 1 ? 's' : ''} found
        {(severity || type || search) && ' (filtered)'}
      </div>

      {/* Table */}
      <div className="panel">
        {loading ? (
          <div className="loading-center"><div className="spinner"></div></div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Severity</th>
                <th>Type</th>
                <th>URL</th>
                <th>Tool</th>
                <th>Found</th>
              </tr>
            </thead>
            <tbody>
              {findings.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="empty-state">
                      <div className="empty-icon"><Search size={40} strokeWidth={1} style={{ opacity: 0.3 }} /></div>
                      <div className="empty-desc">
                        {severity || type || search ? 'No results match your filters' : 'Surface vulnerabilities by running a scan.'}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                findings.map((f, i) => (
                  <>
                    <tr
                      key={f._id}
                      className="clickable"
                      onClick={() => setExpanded(expanded === f._id ? null : f._id)}
                      style={expanded === f._id ? { background: 'var(--bg-hover)' } : {}}
                    >
                      <td>{page * limit + i + 1}</td>
                      <td><span className={`severity-badge ${f.severity}`}>{f.severity}</span></td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }}>
                        {f.type?.replace(/_/g, ' ')}
                      </td>
                      <td style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: '0.72rem',
                        maxWidth: '350px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {f.url}
                      </td>
                      <td>
                        <span className="tag">{f.tool}</span>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.68rem' }}>
                        {formatTime(f.found_at)}
                      </td>
                    </tr>
                    {expanded === f._id && (
                      <tr key={`${f._id}-detail`}>
                        <td colSpan={6} style={{ padding: 0 }}>
                          <div className="detail-panel">
                            <div className="detail-row">
                              <span className="detail-label">Full URL</span>
                              <span className="detail-value">{f.url}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Detail</span>
                              <span className="detail-value">{f.detail}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Tool</span>
                              <span className="detail-value">{f.tool}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Severity</span>
                              <span className="detail-value">
                                <span className={`severity-badge ${f.severity}`}>{f.severity}</span>
                              </span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Type</span>
                              <span className="detail-value">{f.type}</span>
                            </div>
                            <div className="detail-row">
                              <span className="detail-label">Found At</span>
                              <span className="detail-value">{formatTime(f.found_at)}</span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '16px' }}>
          <button
            className="btn btn-secondary btn-sm"
            disabled={page === 0}
            onClick={() => setPage(p => p - 1)}
          >
            ← Prev
          </button>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center' }}>
            Page {page + 1} of {Math.ceil(total / limit)}
          </span>
          <button
            className="btn btn-secondary btn-sm"
            disabled={(page + 1) * limit >= total}
            onClick={() => setPage(p => p + 1)}
          >
            Next →
          </button>
        </div>
      )}

      {/* Clear Confirmation */}
      {showClear && (
        <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && setShowClear(false)}>
          <div className="modal">
            <div className="modal-header">
              <h2>Clear All Findings</h2>
              <button className="modal-close" onClick={() => setShowClear(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="confirm-text">
                This will permanently delete <strong>all {total} findings</strong> for this project. This cannot be undone.
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowClear(false)}>Cancel</button>
              <button className="btn btn-danger" onClick={handleClear}>Clear All</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
