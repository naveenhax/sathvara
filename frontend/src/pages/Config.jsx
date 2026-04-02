import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '../store/projectStore.js'
import { getConfig, saveConfig, testTools } from '../api/client.js'
import toast from 'react-hot-toast'

const DEFAULT_CONFIG = {
  tool_paths: {
    subfinder: 'subfinder',
    httpx: 'httpx',
    nuclei: 'nuclei',
    nuclei_templates: '~/nuclei-templates',
    gau: 'gau',
    dalfox: 'dalfox',
    katana: 'katana',
    waybackurls: 'waybackurls',
    assetfinder: 'assetfinder',
    anew: 'anew',
    gf: 'gf',
    uro: 'uro',
    freq: 'freq',
    gospider: 'gospider',
    sqlmap: 'sqlmap',
    ffuf: 'ffuf',
    'page-fetch': 'page-fetch',
  },
  api_keys: {
    burp_collaborator: '',
    shodan: '',
    chaos: '',
    knoxss: '',
  },
  wordlists: {
    lfi: 'lfi.txt',
    directories: 'directory-list-2.3-medium.txt',
  },
  nuclei_severity: ['critical', 'high', 'medium'],
  scan_timeout: 300,
  threads: 200,
}

export default function Config() {
  const navigate = useNavigate()
  const { activeProject } = useProjectStore()
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [toolHealth, setToolHealth] = useState(null)
  const [testing, setTesting] = useState(false)

  useEffect(() => {
    if (!activeProject) {
      toast('Select a target project first', { icon: '🎯' })
      navigate('/projects')
      return
    }
    loadConfig()
  }, [activeProject])

  const loadConfig = async () => {
    setLoading(true)
    try {
      const res = await getConfig(activeProject._id)
      setConfig(res.data?.data || { ...DEFAULT_CONFIG })
    } catch (e) {
      setConfig({ ...DEFAULT_CONFIG })
    }
    setLoading(false)
  }

  const handleSave = async () => {
    try {
      await saveConfig(activeProject._id, config)
      toast.success('Configuration saved')
    } catch (e) {
      toast.error('Failed to save config')
    }
  }

  const handleReset = () => {
    setConfig({ ...DEFAULT_CONFIG, project_id: activeProject._id })
    toast.success('Reset to defaults')
  }

  const handleTestTools = async () => {
    setTesting(true)
    try {
      const res = await testTools(activeProject._id, config)
      setToolHealth(res.data || {})
      toast.success('Tool check complete')
    } catch (e) {
      toast.error('Failed to test tools')
    }
    setTesting(false)
  }

  const updateToolPath = (tool, value) => {
    setConfig(prev => ({
      ...prev,
      tool_paths: { ...prev.tool_paths, [tool]: value }
    }))
  }

  const updateApiKey = (key, value) => {
    setConfig(prev => ({
      ...prev,
      api_keys: { ...prev.api_keys, [key]: value }
    }))
  }

  const updateWordlist = (key, value) => {
    setConfig(prev => ({
      ...prev,
      wordlists: { ...prev.wordlists, [key]: value }
    }))
  }

  const toggleNucleiSeverity = (sev) => {
    setConfig(prev => {
      const current = prev.nuclei_severity || []
      return {
        ...prev,
        nuclei_severity: current.includes(sev)
          ? current.filter(s => s !== sev)
          : [...current, sev]
      }
    })
  }

  if (loading || !config) {
    return <div className="loading-center"><div className="spinner"></div></div>
  }

  return (
    <div>
      <div className="action-bar">
        <button className="btn btn-primary" onClick={handleSave} id="save-config-btn">
          Save Configuration
        </button>
        <button className="btn btn-secondary" onClick={handleReset}>
          Reset to Defaults
        </button>
        <button
          className="btn btn-secondary"
          onClick={handleTestTools}
          disabled={testing}
          id="test-tools-btn"
        >
          {testing ? '⟳ Testing...' : '⚡ Test All Tools'}
        </button>
      </div>

      {/* Tool Health Grid */}
      {toolHealth && (
        <div className="config-section">
          <div className="config-section-title">Tool Health</div>
          <div className="tool-health-grid stagger-in">
            {Object.entries(toolHealth).map(([tool, status]) => (
              <div key={tool} className="tool-health-item">
                <span className={status === 'ok' ? 'status-ok' : 'status-missing'}>
                  {status === 'ok' ? '✓' : '✗'}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>{tool}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tool Paths */}
      <div className="config-section">
        <div className="config-section-title">Tool Paths</div>
        <div className="config-grid">
          {Object.entries(config.tool_paths || {}).map(([tool, path]) => (
            <div key={tool} className="input-group">
              <label className="input-label">{tool}</label>
              <input
                className="input-field"
                value={path}
                onChange={e => updateToolPath(tool, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* API Keys */}
      <div className="config-section">
        <div className="config-section-title">API Keys</div>
        <div className="config-grid">
          {Object.entries(config.api_keys || {}).map(([key, value]) => (
            <div key={key} className="input-group">
              <label className="input-label">{key.replace(/_/g, ' ')}</label>
              <input
                className="input-field"
                type="password"
                value={value}
                placeholder="Not configured"
                onChange={e => updateApiKey(key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Wordlists */}
      <div className="config-section">
        <div className="config-section-title">Wordlists</div>
        <div className="config-grid">
          {Object.entries(config.wordlists || {}).map(([key, value]) => (
            <div key={key} className="input-group">
              <label className="input-label">{key}</label>
              <input
                className="input-field"
                value={value}
                onChange={e => updateWordlist(key, e.target.value)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Nuclei Severity */}
      <div className="config-section">
        <div className="config-section-title">Nuclei Severity Filter</div>
        <div className="severity-toggles">
          {['critical', 'high', 'medium', 'low', 'info'].map(sev => (
            <button
              key={sev}
              className={`severity-toggle ${(config.nuclei_severity || []).includes(sev) ? 'active' : ''}`}
              onClick={() => toggleNucleiSeverity(sev)}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Scan Settings */}
      <div className="config-section">
        <div className="config-section-title">Scan Settings</div>

        <div className="input-group">
          <label className="input-label">Scan Timeout (seconds)</label>
          <div className="slider-container">
            <input
              type="range"
              min="60"
              max="1800"
              step="30"
              value={config.scan_timeout || 300}
              onChange={e => setConfig(prev => ({ ...prev, scan_timeout: parseInt(e.target.value) }))}
            />
            <span className="slider-value">{config.scan_timeout || 300}s</span>
          </div>
        </div>

        <div className="input-group">
          <label className="input-label">Threads</label>
          <div className="slider-container">
            <input
              type="range"
              min="10"
              max="500"
              step="10"
              value={config.threads || 200}
              onChange={e => setConfig(prev => ({ ...prev, threads: parseInt(e.target.value) }))}
            />
            <span className="slider-value">{config.threads || 200}</span>
          </div>
        </div>
      </div>
    </div>
  )
}
