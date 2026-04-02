import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '../store/projectStore.js'
import { getProjectStats, getFindings, getScans } from '../api/client.js'
import toast from 'react-hot-toast'
import {
  BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell
} from 'recharts'

const SEV_COLORS = {
  critical: '#ff1744',
  high: '#ff6e40',
  medium: '#ffc400',
  low: '#69f0ae',
  info: '#40c4ff',
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { activeProject } = useProjectStore()
  const [stats, setStats] = useState(null)
  const [recentFindings, setRecentFindings] = useState([])
  const [scans, setScans] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeProject) {
      toast('Select a target project first', { icon: '🎯' })
      navigate('/projects')
      return
    }

    async function load() {
      setLoading(true)
      try {
        const [statsRes, findingsRes, scansRes] = await Promise.all([
          getProjectStats(activeProject._id),
          getFindings(activeProject._id, { limit: 10 }),
          getScans(activeProject._id),
        ])
        setStats(statsRes.data?.data)
        setRecentFindings(findingsRes.data?.data?.findings || [])
        setScans(scansRes.data?.data || [])
      } catch (e) {
        console.error(e)
      }
      setLoading(false)
    }

    load()
  }, [activeProject])

  if (loading) {
    return <div className="loading-center"><div className="spinner"></div></div>
  }

  if (!stats) return null

  const severityData = Object.entries(stats.by_severity || {}).map(([name, value]) => ({
    name: name.toUpperCase(),
    value,
    color: SEV_COLORS[name]
  }))

  const typeData = Object.entries(stats.by_type || {}).map(([name, value]) => ({
    name: name.replace(/_/g, ' '),
    value,
  }))

  const scanTimeline = scans.slice(0, 15).reverse().map((s, i) => ({
    name: `#${i + 1}`,
    findings: s.findings_count || 0,
    date: s.started_at ? new Date(s.started_at).toLocaleDateString() : 'N/A',
  }))

  const formatTime = (ts) => {
    if (!ts) return ''
    const d = new Date(ts)
    const now = new Date()
    const diff = Math.floor((now - d) / 60000)
    if (diff < 1) return 'just now'
    if (diff < 60) return `${diff}m ago`
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`
    return d.toLocaleDateString()
  }

  return (
    <div className="stagger-in">
      {/* Stat Cards */}
      <div className="stats-grid">
        {['critical', 'high', 'medium', 'low', 'info'].map(sev => (
          <div key={sev} className={`stat-card ${sev}`}>
            <div className="stat-label">{sev}</div>
            <div className="stat-value">{stats.by_severity?.[sev] || 0}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="charts-grid">
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Findings by Type</span>
          </div>
          <div className="panel-body" style={{ height: 280 }}>
            {typeData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeData} margin={{ top: 5, right: 20, bottom: 30, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#5f6368', fontSize: 10, fontFamily: "'Orbitron', sans-serif" }}
                    angle={-30}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis tick={{ fill: '#5f6368', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#14141e',
                      border: '1px solid rgba(0,212,255,0.2)',
                      borderRadius: 6,
                      fontFamily: "'Rajdhani', sans-serif",
                      color: '#e8eaed'
                    }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {typeData.map((_, i) => (
                      <Cell key={i} fill={`hsl(${190 + i * 15}, 100%, ${55 - i * 3}%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">📊</div>
                <div className="empty-desc">No findings data yet</div>
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Scan Timeline</span>
          </div>
          <div className="panel-body" style={{ height: 280 }}>
            {scanTimeline.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scanTimeline} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                  <XAxis dataKey="name" tick={{ fill: '#5f6368', fontSize: 10 }} />
                  <YAxis tick={{ fill: '#5f6368', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      background: '#14141e',
                      border: '1px solid rgba(0,212,255,0.2)',
                      borderRadius: 6,
                      fontFamily: "'Rajdhani', sans-serif",
                      color: '#e8eaed'
                    }}
                  />
                  <defs>
                    <linearGradient id="iceGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#00d4ff" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <Area
                    type="monotone"
                    dataKey="findings"
                    stroke="#00d4ff"
                    strokeWidth={2}
                    fill="url(#iceGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">📈</div>
                <div className="empty-desc">No scans run yet</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row */}
      <div className="charts-grid">
        {/* Recent Findings Feed */}
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Recent Findings</span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              {stats.total} total
            </span>
          </div>
          <div className="panel-body" style={{ maxHeight: 300, overflowY: 'auto' }}>
            {recentFindings.length > 0 ? (
              recentFindings.map((f, i) => (
                <div key={f._id || i} className="feed-item">
                  <span className={`severity-badge ${f.severity}`}>{f.severity}</span>
                  <span className="feed-url" title={f.url}>{f.url}</span>
                  <span className="feed-time">{formatTime(f.found_at)}</span>
                </div>
              ))
            ) : (
              <div className="empty-state" style={{ padding: '30px' }}>
                <div className="empty-desc">No findings yet. Run a scan.</div>
              </div>
            )}
          </div>
        </div>

        {/* Stats Summary */}
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Target Summary</span>
          </div>
          <div className="panel-body">
            <div style={{ display: 'grid', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-ghost)' }}>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-heading)', fontSize: '0.65rem', letterSpacing: '2px', textTransform: 'uppercase' }}>Total Findings</span>
                <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--ice-primary)' }}>{stats.total}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-ghost)' }}>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-heading)', fontSize: '0.65rem', letterSpacing: '2px', textTransform: 'uppercase' }}>Subdomains</span>
                <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--sev-info)' }}>{stats.subdomains || 0}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border-ghost)' }}>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-heading)', fontSize: '0.65rem', letterSpacing: '2px', textTransform: 'uppercase' }}>Total Scans</span>
                <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--text-primary)' }}>{scans.length}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0' }}>
                <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-heading)', fontSize: '0.65rem', letterSpacing: '2px', textTransform: 'uppercase' }}>Last Scan</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {stats.last_scan?.started_at ? formatTime(stats.last_scan.started_at) : 'Never'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
