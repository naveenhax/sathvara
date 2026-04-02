import axios from 'axios'

const BASE = window.location.origin
export const api = axios.create({ baseURL: BASE })

// Projects
export const getProjects     = ()      => api.get('/api/projects')
export const createProject   = (d)     => api.post('/api/projects', d)
export const updateProject   = (id, d) => api.put(`/api/projects/${id}`, d)
export const deleteProject   = (id)    => api.delete(`/api/projects/${id}`)
export const getProjectStats = (id)    => api.get(`/api/projects/${id}/stats`)

// Scans
export const runScan    = (d)   => api.post('/api/scans/run', d)
export const getScans   = (pid) => api.get(`/api/scans/${pid}`)
export const stopScan   = (sid) => api.post(`/api/scans/${sid}/stop`)
export const retryScan  = (sid) => api.post(`/api/scans/retry/${sid}`)
export const deleteScan = (sid) => api.delete(`/api/scans/${sid}`)
export const getScanLogs = (sid, skip = 0, limit = 200) => api.get(`/api/scans/${sid}/logs`, { params: { skip, limit } })

// Findings
export const getFindings    = (pid, p) => api.get(`/api/findings/${pid}`, { params: p })
export const exportFindings = (pid, f) => api.get(`/api/findings/${pid}/export`, { params: { format: f }, responseType: 'blob' })
export const clearFindings  = (pid)    => api.delete(`/api/findings/${pid}`)

// Config
export const getConfig  = (pid)    => api.get(`/api/config/${pid}`)
export const saveConfig = (pid, d) => api.post(`/api/config/${pid}`, d)
export const testTools = async (projectId, configData = null) => {
  const res = await api.post(`/api/config/${projectId}/test`, configData || {})
  return res.data;
}

// WebSocket
export const scanSocket = (sid) => {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  return new WebSocket(`${proto}//${window.location.host}/ws/logs/${sid}`)
}
