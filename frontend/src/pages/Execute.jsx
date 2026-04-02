import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '../store/projectStore.js'
import { runScan, getScans, stopScan, deleteScan, retryScan } from '../api/client.js'
import LiveTerminal from '../components/LiveTerminal.jsx'
import toast from 'react-hot-toast'
import { Search, Bug, Database, Globe, FolderOpen, FileCode2, LockOpen, FlaskConical, Github, KeyRound, Radio, Zap, RotateCcw } from 'lucide-react'

const MODULES = [
  { id: 'recon', name: 'Recon', desc: 'Subdomain discovery & probing', icon: <Search size={22} strokeWidth={1.5} /> },
  { id: 'xss', name: 'XSS', desc: 'Cross-site scripting detection', icon: <Bug size={22} strokeWidth={1.5} /> },
  { id: 'sqli', name: 'SQLi', desc: 'SQL & NoSQL injection testing', icon: <Database size={22} strokeWidth={1.5} /> },
  { id: 'ssrf', name: 'SSRF', desc: 'Server-side request forgery', icon: <Globe size={22} strokeWidth={1.5} /> },
  { id: 'lfi', name: 'LFI', desc: 'Local file inclusion', icon: <FolderOpen size={22} strokeWidth={1.5} /> },
  { id: 'redirect', name: 'Redirect', desc: 'Open redirect detection', icon: <FileCode2 size={22} strokeWidth={1.5} /> },
  { id: 'cors', name: 'CORS', desc: 'CORS misconfiguration', icon: <LockOpen size={22} strokeWidth={1.5} /> },
  { id: 'proto_pollution', name: 'Proto Pollution', desc: 'Prototype pollution', icon: <FlaskConical size={22} strokeWidth={1.5} /> },
  { id: 'git_exposure', name: 'Git Exposure', desc: '.git directory detection', icon: <Github size={22} strokeWidth={1.5} /> },
  { id: 'js_secrets', name: 'JS Secrets', desc: 'Secrets in JavaScript files', icon: <KeyRound size={22} strokeWidth={1.5} /> },
  { id: 'nuclei', name: 'Nuclei', desc: 'Template-based vulnerability scan', icon: <Radio size={22} strokeWidth={1.5} /> },
]

export default function Execute() {
  const navigate = useNavigate()
  const { activeProject } = useProjectStore()
  const [selectedModules, setSelectedModules] = useState(['recon'])
  const [scanning, setScanning] = useState(false)
  const [currentScanId, setCurrentScanId] = useState(null)
  const [scans, setScans] = useState([])

  useEffect(() => {
    if (!activeProject) {
      toast('Select a target project first', { icon: '🎯' })
      navigate('/projects')
      return
    }
    loadScans()
  }, [activeProject])

  const loadScans = async () => {
    if (!activeProject) return
    try {
      const res = await getScans(activeProject._id)
      setScans(res.data?.data || [])
    } catch (e) {
      console.error(e)
    }
  }

  const toggleModule = (id) => {
    setSelectedModules(prev =>
      prev.includes(id)
        ? prev.filter(m => m !== id)
        : [...prev, id]
    )
  }

  const selectAll = () => {
    setSelectedModules(MODULES.map(m => m.id))
  }

  const handleLaunch = async () => {
    if (selectedModules.length === 0) {
      toast.error('Select at least one module')
      return
    }

    try {
      setScanning(true)
      const res = await runScan({
        project_id: activeProject._id,
        domain: activeProject.domain,
        modules: selectedModules,
      })
      const scanId = res.data?.data?.scan_id
      setCurrentScanId(scanId)
      toast.success('Scan launched')
      loadScans()
    } catch (e) {
      toast.error('Failed to launch scan')
      setScanning(false)
    }
  }

  const handleStopScan = async (scanId) => {
    if (!scanId) return
    try {
      await stopScan(scanId)
      toast.success('Scan stopped')
      if (scanId === currentScanId) {
        setScanning(false)
      }
      loadScans()
    } catch (e) {
      toast.error('Failed to stop scan')
    }
  }

  const handleRetryScan = async (scanId) => {
    if (!scanId) return
    try {
      setScanning(true)
      setCurrentScanId(scanId)
      await retryScan(scanId)
      toast.success('Resuming scan...')
      loadScans()
    } catch (e) {
      toast.error('Failed to resume scan')
      setScanning(false)
    }
  }

  const handleScanComplete = (data) => {
    setScanning(false)
    loadScans()
    if (data.event === 'scan_complete') {
      toast.success(`Scan complete — ${data.findings_count || 0} findings`)
    } else if (data.event === 'scan_error') {
      toast.error('Scan failed')
    }
  }

  const handleDeleteScan = async (id) => {
    try {
      await deleteScan(id)
      toast.success('Scan deleted')
      loadScans()
    } catch (e) {
      toast.error('Failed to delete scan')
    }
  }

  const formatDate = (d) => d ? new Date(d).toLocaleString() : 'N/A'

  const statusColor = (s) => {
    switch (s) {
      case 'completed': return 'var(--sev-low)'
      case 'running': return 'var(--ice-primary)'
      case 'failed': return 'var(--sev-critical)'
      case 'stopped': return 'var(--sev-medium)'
      default: return 'var(--text-muted)'
    }
  }

  return (
    <div>
      {/* Target Info */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        marginBottom: '20px',
        padding: '14px 20px',
        background: 'var(--bg-card)',
        border: '1px solid var(--border-ghost)',
        borderRadius: '10px'
      }}>
        <span style={{ fontFamily: 'var(--font-heading)', fontSize: '0.65rem', letterSpacing: '3px', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          TARGET
        </span>
        <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--ice-primary)', fontWeight: 600 }}>
          {activeProject?.domain}
        </span>
        {scanning && (
          <div className="scan-indicator">
            <span className="dot"></span>
            SCANNING
          </div>
        )}
      </div>

      {/* Module Selection */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>
          Scan Configuration
        </span>
        <button className="btn btn-ghost btn-sm" onClick={selectAll}>Select All Modules</button>
      </div>

      <div className="modules-grid stagger-in">
        {MODULES.map(m => (
          <div
            key={m.id}
            className={`module-card ${selectedModules.includes(m.id) ? 'selected' : ''}`}
            onClick={() => toggleModule(m.id)}
            style={{ padding: '16px', borderRadius: '4px', textAlign: 'center' }}
          >
            <div style={{ color: selectedModules.includes(m.id) ? 'var(--text-primary)' : 'var(--text-muted)', marginBottom: '10px', display: 'flex', justifyContent: 'center' }}>
              {m.icon}
            </div>
            <div className="module-name" style={{ fontSize: '0.85rem' }}>{m.name}</div>
            <div className="module-desc" style={{ fontSize: '0.75rem', opacity: 0.7 }}>{m.desc}</div>
          </div>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="action-bar" style={{ marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          className="btn btn-primary"
          onClick={handleLaunch}
          disabled={scanning}
          id="launch-scan-btn"
          style={scanning ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
        >
          <Zap size={16} fill="currentColor" /> Initialize Attack
        </button>
        {scanning && (
          <button className="btn btn-danger" onClick={() => handleStopScan(currentScanId)} id="stop-scan-btn">
            Stop Scan
          </button>
        )}
        <div className="spacer"></div>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          {selectedModules.length} module{selectedModules.length !== 1 ? 's' : ''} selected
        </span>
      </div>

      {/* Live Terminal */}
      <LiveTerminal scanId={currentScanId} onComplete={handleScanComplete} />

      {/* Scan History */}
      <div className="panel" style={{ marginTop: '24px' }}>
        <div className="panel-header">
          <span className="panel-title">Scan History</span>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Scan ID</th>
              <th>Status</th>
              <th>Modules</th>
              <th>Findings</th>
              <th>Started</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {scans.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state" style={{ padding: '30px' }}>
                    <div className="empty-desc">No scans yet. Launch your first scan above.</div>
                  </div>
                </td>
              </tr>
            ) : (
              scans.map(s => (
                <tr key={s._id} onClick={() => setCurrentScanId(s._id)} style={{ cursor: 'pointer' }}>
                  <td>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                      {s._id.slice(0, 12)}...
                    </span>
                  </td>
                  <td>
                    <span style={{ color: statusColor(s.status), fontWeight: 700, fontFamily: 'var(--font-heading)', fontSize: '0.7rem', letterSpacing: '1px', textTransform: 'uppercase' }}>
                      {s.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                      {(s.modules || []).slice(0, 4).map((m, i) => (
                        <span key={i} className="tag">{m}</span>
                      ))}
                      {(s.modules || []).length > 4 && (
                        <span className="tag">+{s.modules.length - 4}</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className={`findings-badge ${(s.findings_count || 0) === 0 ? 'zero' : ''}`}>
                      {s.findings_count || 0}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                    {formatDate(s.started_at)}
                  </td>
                  <td>
                    {(s.status === 'running' || s.status === 'pending') && (
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginRight: '8px', color: 'var(--sev-medium)', borderColor: 'var(--border-subtle)' }}
                        onClick={(e) => { e.stopPropagation(); handleStopScan(s._id); }}
                      >
                        Stop
                      </button>
                    )}
                    {(s.status === 'failed' || s.status === 'stopped' || s.status === 'completed') && (
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ marginRight: '8px' }}
                        onClick={(e) => { e.stopPropagation(); handleRetryScan(s._id); }}
                      >
                        <RotateCcw size={12} style={{ marginRight: '4px' }} /> Resume
                      </button>
                    )}
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={(e) => { e.stopPropagation(); handleDeleteScan(s._id); }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
